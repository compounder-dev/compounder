#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
export AWS_REGION=af-south-1 AWS_DEFAULT_REGION=af-south-1 AWS_PAGER=""
stack=compounder-league-sandbox
mkdir -p cache/aws
aws cloudformation describe-stacks --stack-name "$stack" --query 'Stacks[0].Outputs' --output json >cache/aws/stack.json
npm run build
node cloud/build.mjs "$@"
bucket=$(node -p "require('./cache/aws/stack.json').find(x=>x.OutputKey==='Bucket').OutputValue")
release=$(node -p "require('./cache/aws/release.json').release")
key=builds/$(node -p "require('./cache/aws/release.json').codeHash").zip
aws s3 cp cache/aws/app.zip "s3://$bucket/$key" --only-show-errors
aws cloudformation deploy --template-file deploy/aws/stack.yml --stack-name "$stack" --parameter-overrides "Bundle=$key" "Release=$release" --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset
node cloud/smoke.mjs

