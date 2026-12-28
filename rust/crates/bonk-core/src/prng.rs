//! Exact Mulberry32 PRNG port of `src/core/prng.ts` using wrapping `u32` arithmetic.

const UINT32_SIZE: f64 = 4_294_967_296.0; // 0x1_0000_0000
const STATE_INCREMENT: u32 = 0x6d2b_79f5;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Prng {
    a: u32,
}

impl Prng {
    #[inline]
    pub fn new(seed: i64) -> Self {
        Self { a: seed as u32 }
    }

    #[inline]
    pub fn from_u32(seed: u32) -> Self {
        Self { a: seed }
    }

    #[inline]
    pub fn set_seed(&mut self, seed: i64) {
        self.a = seed as u32;
    }

    #[inline]
    pub fn get_state(&self) -> u32 {
        self.a
    }

    #[inline]
    pub fn set_state(&mut self, state: u32) {
        self.a = state;
    }

    /// Generates the next float in `[0, 1)`, matching JS Mulberry32 bit-for-bit.
    #[inline]
    pub fn next(&mut self) -> f64 {
        self.a = self.a.wrapping_add(STATE_INCREMENT);
        let mut t = self.a;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        ((t ^ (t >> 14)) as f64) / UINT32_SIZE
    }

    /// Generates a uniform integer in inclusive `[min, max]`, matching `PRNG.nextInt` exactly.
    pub fn next_int(&mut self, min: i64, max: i64) -> i64 {
        assert!(min <= max, "Invalid range: min ({min}) cannot be greater than max ({max})");
        let range = (max as i128) - (min as i128) + 1;
        assert!(
            (1..=0x1_0000_0000).contains(&range),
            "Invalid range size: next_int supports at most 2^32 values"
        );
        let range_u64 = range as u64;

        if range_u64 & (range_u64 - 1) == 0 {
            let value = (self.next() * UINT32_SIZE) as u64;
            let div = (0x1_0000_0000u64) / range_u64;
            return (value / div) as i64 + min;
        }

        let limit = 0x1_0000_0000u64 - (0x1_0000_0000u64 % range_u64);
        loop {
            let value = (self.next() * UINT32_SIZE) as u64;
            if value < limit {
                return (value % range_u64) as i64 + min;
            }
        }
    }
}
