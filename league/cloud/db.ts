import { DynamoDBClient, GetItemCommand, PutItemCommand } from '@aws-sdk/client-dynamodb'
import { gzipSync, gunzipSync } from 'node:zlib'

const client = new DynamoDBClient({})
const TableName = process.env.LEAGUE_TABLE!
export async function read(id: string) {
  const { Item } = await client.send(
    new GetItemCommand({ TableName, Key: { id: { S: id } }, ConsistentRead: true }),
  )
  if (!Item || (Item.expires && Number(Item.expires.N) <= Date.now() / 1000)) return null
  return { rev: Number(Item.rev.N), val: JSON.parse(gunzipSync(Item.body.B!).toString('utf8')) }
}
export async function write(id: string, rev: number, val: unknown, ttlSeconds = 0) {
  const data = gzipSync(JSON.stringify(val))
  if (data.byteLength > 375000) throw Error('Size limit')
  const now = Math.floor(Date.now() / 1000)
  await client.send(
    new PutItemCommand({
      TableName,
      Item: {
        id: { S: id },
        rev: { N: String(rev + 1) },
        body: { B: data },
        ...(ttlSeconds ? { expires: { N: String(now + ttlSeconds) } } : {}),
      },
      ConditionExpression: rev ? 'rev = :previous' : 'attribute_not_exists(id) OR expires <= :now',
      ExpressionAttributeValues: rev ? { ':previous': { N: String(rev) } } : { ':now': { N: String(now) } },
    }),
  )
}
export async function mutate<T, R>(id: string, empty: () => T, fn: (state: T) => R, ttl = 0) {
  for (let i = 0; i < 5; i++) {
    const existing = await read(id),
      state: T = existing?.val || empty()
    const initial = JSON.stringify(state)
    const result = fn(state)
    if (initial === JSON.stringify(state) && existing) return result
    try {
      await write(id, existing?.rev || 0, state, ttl)
      return result
    } catch (e: any) {
      if (e.name !== 'ConditionalCheckFailedException') throw e
    }
  }
  throw Error('The league changed. Refresh and try again.')
}
