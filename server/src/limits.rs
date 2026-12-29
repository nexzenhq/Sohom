use std::{
    collections::HashMap,
    sync::Mutex,
    time::{Duration, Instant},
};

use crate::error::AppError;

/// Counts tries per key inside a fixed window, so guessing one password or PIN locks
/// only that account or meal. Kept in memory: the API is a single process, and a
/// restart clearing the counters is harmless.
pub struct Attempts {
    max: u32,
    window: Duration,
    seen: Mutex<HashMap<String, (u32, Instant)>>,
}

/// Expired keys are swept once the map grows past this, which bounds its memory.
const SWEEP_AT: usize = 1_000;

impl Attempts {
    pub fn new(max: u32, window: Duration) -> Self {
        Self {
            max,
            window,
            seen: Mutex::new(HashMap::new()),
        }
    }

    /// Counts a try before it runs, so parallel guesses cannot slip past the limit.
    /// Call `clear` once the try turns out to be right.
    pub fn begin(&self, key: &str) -> Result<(), AppError> {
        let now = Instant::now();
        let mut seen = self.seen.lock().unwrap_or_else(|e| e.into_inner());
        if seen.len() >= SWEEP_AT {
            seen.retain(|_, (_, started)| now.duration_since(*started) < self.window);
        }
        let entry = seen.entry(key.to_string()).or_insert((0, now));
        if now.duration_since(entry.1) >= self.window {
            *entry = (0, now);
        }
        if entry.0 >= self.max {
            return Err(AppError::too_many_attempts());
        }
        entry.0 += 1;
        Ok(())
    }

    pub fn clear(&self, key: &str) {
        self.seen
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(key);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn locks_one_key_until_the_window_passes() {
        let attempts = Attempts::new(2, Duration::from_millis(40));
        assert!(attempts.begin("a").is_ok());
        assert!(attempts.begin("a").is_ok());
        assert!(attempts.begin("a").is_err());
        assert!(attempts.begin("b").is_ok());
        std::thread::sleep(Duration::from_millis(50));
        assert!(attempts.begin("a").is_ok());
    }

    #[test]
    fn a_right_answer_starts_over() {
        let attempts = Attempts::new(1, Duration::from_secs(60));
        assert!(attempts.begin("a").is_ok());
        attempts.clear("a");
        assert!(attempts.begin("a").is_ok());
    }
}
