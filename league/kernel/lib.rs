//! A league replay. Play is remembered, money never enters the kernel.
//! Fresh observations for each bucket are binary company selections.
use recursivedb_kernel::*;
use std::cell::RefCell;

const LIMIT: u32 = 4096;
struct Memory {
    bound: Vec<Bound>,
    kernel: Kernel,
}
impl Memory {
    fn new() -> Self {
        Self {
            bound: Vec::new(),
            kernel: Kernel::with_capacity(64),
        }
    }
}
thread_local! {static MEMORY:RefCell<Memory>=RefCell::new(Memory::new());}
fn bucket(group: u32) -> StateBucket {
    StateBucket::of(&sha256(&[b"league/v1", &group.to_le_bytes()]))
}
#[unsafe(no_mangle)]
pub extern "C" fn reset() {
    MEMORY.with(|m| *m.borrow_mut() = Memory::new())
}
#[unsafe(no_mangle)]
pub extern "C" fn observe(seq: u32, group: u32, correct: u32, at: f64) -> u32 {
    observe_decision(seq, group, correct, at - 1., at)
}
#[unsafe(no_mangle)]
pub extern "C" fn observe_decision(
    seq: u32,
    group: u32,
    correct: u32,
    decided: f64,
    at: f64,
) -> u32 {
    if group > 63
        || seq >= LIMIT
        || correct > 1
        || !(0.0..at).contains(&decided)
        || !(1.0..4_102_444_800_000.).contains(&at)
    {
        return 0;
    }
    MEMORY.with(|m| {
        let mut m = m.borrow_mut();
        if m.bound.len() != seq as usize {
            return 0;
        }
        let digest = sha256(&[
            b"league:answered",
            &seq.to_le_bytes(),
            &group.to_le_bytes(),
            &(decided as i64).to_le_bytes(),
            &(at as i64).to_le_bytes(),
        ]);
        let rec = TransitionRecord::seal(
            &TransitionInput {
                entity_hash: digest[..16].try_into().unwrap(),
                session_hash: digest[16..].try_into().unwrap(),
                state_blob: digest,
                action_blob: sha256(&[b"league:try", &group.to_le_bytes()]),
                policy_version: 1,
                modality: Modality::Text,
                flags: 0,
                decision_time_ms: decided as i64,
                cost_micros: 0,
                latency_ms: 0,
                bucket: Some(bucket(group)),
                scope: Scope::Org,
                consent: Consent::None,
            },
            365,
            0,
        );
        let id = *rec.id();
        let digest = sha256(&[b"league:outcome", &id, &correct.to_le_bytes()]);
        let mut bound = Bound::unbound(rec);
        bound.bind_in_metric_order(&OutcomeRecord {
            id: digest[..16].try_into().unwrap(),
            metric_id: 1,
            source: OutcomeSource::Explicit,
            target: OutcomeTarget::Transition(id),
            score_bps: if correct == 1 {
                ScoreBps::MAX
            } else {
                ScoreBps::ZERO
            },
            valid_time_ms: at as i64,
            bound_time_ms: at as i64,
            confidence_bps: ConfidenceBps::FULL,
            evidence_blob: digest,
            scope: Scope::Org,
        });
        m.bound.push(bound);
        1
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn compile(at: f64) -> u32 {
    if !(1.0..4_102_444_800_000.).contains(&at) {
        return 0;
    }
    MEMORY.with(|m| {
        let Memory { bound, kernel } = &mut *m.borrow_mut();
        let mut events: Vec<_> = bound
            .iter()
            .filter_map(|b| match b.side() {
                Side::Train(t) => Some(t),
                _ => None,
            })
            .collect();
        kernel.rebuild(&mut events, at as i64);
        events.len() as u32
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn accuracy(group: u32) -> u32 {
    MEMORY.with(|m| {
        m.borrow()
            .kernel
            .entry(bucket(group))
            .and_then(|e| e.arms.iter().flatten().find(|a| a.policy_version == 1))
            .map_or(0, |a| (a.support << 16) | a.outcome_bps as u32)
    })
}
#[test]
fn empty_duplicate_mixed_and_separate() {
    let t = 1797500000000.0;
    reset();
    assert_eq!(accuracy(0), 0);
    assert_eq!(observe_decision(0, 0, 1, t, t), 0);
    assert_eq!(observe_decision(0, 0, 1, t + 2500., t), 0);
    assert_eq!(observe_decision(0, 0, 1, t - 86400000., t), 1);
    assert_eq!(observe(0, 0, 1, t), 0);
    assert_eq!(accuracy(0), 0);
    assert_eq!(observe(1, 0, 0, t), 1);
    assert_eq!(observe(2, 1, 1, t), 1);
    assert_eq!(observe(3, 3, 2, t), 0);
    assert_eq!(compile(t), 3);
    assert_eq!(accuracy(0) >> 16, 2);
    // The winning decision is a day older than the losing decision.
    assert!((1..5000).contains(&(accuracy(0) & 65535)));
    assert_eq!(observe(3, 2, 1, t), 1);
    assert_eq!(observe(4, 2, 0, t), 1);
    assert_eq!(compile(t), 5);
    assert_eq!(accuracy(2), 2 * 65536 + 5000);
    assert_eq!(accuracy(1), 65536 + 10000);
    assert_eq!(accuracy(3), 0);
    reset();
    assert_eq!(accuracy(1), 0);
}
