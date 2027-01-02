//! FSRS-5, the same sums as server/fsrs.js.
pub const DAY: f64 = 86_400_000.0;
const W: [f64; 19] = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const DECAY: f64 = -0.5;
const FACTOR: f64 = 19.0 / 81.0;

#[derive(Clone, Copy, Debug)]
pub struct Card { pub s: f64, pub d: f64, pub last: f64, pub due: f64, pub reps: i64, pub lapses: i64, pub rating: i64 }

/// JavaScript's Math.round: halves go up.
pub fn round(x: f64) -> f64 { (x + 0.5).floor() }
fn first_d(g: f64) -> f64 { W[4] - (W[5] * (g - 1.0)).exp() + 1.0 }
pub fn recall(s: f64, days: f64) -> f64 { (1.0 + FACTOR * days.max(0.0) / s).powf(DECAY) }
pub fn interval(s: f64, target: f64) -> f64 { (s / FACTOR) * (target.powf(1.0 / DECAY) - 1.0) }

/// rating: 1 again, 2 hard, 3 good, 4 easy
pub fn review(card: Option<Card>, rating: i64, now: f64, target: f64) -> Card {
    let gi = rating.clamp(1, 4);
    let g = gi as f64;
    let (mut s, d) = match card {
        None => (W[gi as usize - 1], first_d(g).clamp(1.0, 10.0)),
        Some(c) => {
            let days = ((now - c.last) / DAY).max(0.0);
            let r = recall(c.s, days);
            let next = c.d + (-W[6] * (g - 3.0)) * (10.0 - c.d) / 9.0;
            let mut s = if days < 1.0 { c.s * (W[17] * (g - 3.0 + W[18])).exp() }
                else if gi == 1 { c.s.min(W[11] * c.d.powf(-W[12]) * ((c.s + 1.0).powf(W[13]) - 1.0) * (W[14] * (1.0 - r)).exp()) }
                else { c.s * (1.0 + W[8].exp() * (11.0 - c.d) * c.s.powf(-W[9]) * ((W[10] * (1.0 - r)).exp() - 1.0) * if gi == 2 { W[15] } else { 1.0 } * if gi == 4 { W[16] } else { 1.0 }) };
            // Repeating a card several times in one sitting must not inflate how long it is assumed to last.
            if days < 1.0 && gi > 1 { s = s.min(c.s * 1.15); }
            (s, (W[7] * first_d(4.0) + (1.0 - W[7]) * next).clamp(1.0, 10.0))
        }
    };
    s = s.clamp(0.05, 36500.0);
    let mut wait = if gi == 1 { 10.0 / 1440.0 } else { interval(s, target).max(0.5) };
    if card.is_none() && gi < 4 { wait = wait.min(1.0); }
    Card { s, d, last: now, due: round(now + wait * DAY), reps: card.map_or(0, |c| c.reps) + 1, lapses: card.map_or(0, |c| c.lapses) + i64::from(gi == 1 && card.is_some()), rating: gi }
}
