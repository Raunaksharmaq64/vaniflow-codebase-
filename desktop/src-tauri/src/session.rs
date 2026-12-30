//! Authoritative native recording & transcription session state machine.
//! Prevents duplicate sessions, rapid auto-repeat re-entry, and stale updates.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum NativeSessionState {
    Idle,
    Activating,
    RequestingPermission,
    Recording,
    Stopping,
    Preprocessing,
    ModelLoading,
    Queued,
    Transcribing,
    ValidatingTarget,
    Inserting,
    Completed,
    Cancelling,
    Cancelled,
    TargetUnavailable,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SessionSnapshot {
    pub session_id: u64,
    pub state: NativeSessionState,
    pub error_message: Option<String>,
}

pub struct SessionCoordinator {
    next_id: u64,
    active_id: u64,
    state: NativeSessionState,
    error_message: Option<String>,
}

impl Default for SessionCoordinator {
    fn default() -> Self {
        Self::new()
    }
}

impl SessionCoordinator {
    pub fn new() -> Self {
        Self {
            next_id: 1,
            active_id: 0,
            state: NativeSessionState::Idle,
            error_message: None,
        }
    }

    pub fn snapshot(&self) -> SessionSnapshot {
        SessionSnapshot {
            session_id: self.active_id,
            state: self.state,
            error_message: self.error_message.clone(),
        }
    }

    pub fn is_busy(&self) -> bool {
        !matches!(
            self.state,
            NativeSessionState::Idle
                | NativeSessionState::Completed
                | NativeSessionState::Cancelled
                | NativeSessionState::TargetUnavailable
                | NativeSessionState::Error
        )
    }

    /// Starts a new session if none is active. Returns `None` on duplicate activation.
    pub fn begin_session(&mut self) -> Option<u64> {
        if self.is_busy() {
            return None;
        }
        let id = self.next_id;
        self.next_id += 1;
        self.active_id = id;
        self.state = NativeSessionState::Activating;
        self.error_message = None;
        Some(id)
    }

    /// Transitions the active session. Ignores stale session IDs.
    pub fn transition(
        &mut self,
        session_id: u64,
        next: NativeSessionState,
        error: Option<String>,
    ) -> bool {
        if session_id != self.active_id {
            return false;
        }
        self.state = next;
        self.error_message = error;
        true
    }

    /// Transitions an active Recording session into Stopping WITHOUT cancelling its ID,
    /// so subsequent transcription and validated text insertion remain authorized.
    pub fn begin_stopping(&mut self) -> Option<u64> {
        if self.state != NativeSessionState::Recording
            && self.state != NativeSessionState::Activating
            && self.state != NativeSessionState::RequestingPermission
        {
            return None;
        }
        self.state = NativeSessionState::Stopping;
        Some(self.active_id)
    }

    pub fn cancel_active(&mut self) -> Option<u64> {
        if !self.is_busy() {
            return None;
        }
        self.state = NativeSessionState::Cancelled;
        self.error_message = None;
        Some(self.active_id)
    }

    pub fn reset(&mut self) {
        self.state = NativeSessionState::Idle;
        self.error_message = None;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prevents_duplicate_sessions_and_stale_transitions() {
        let mut coord = SessionCoordinator::new();
        let s1 = coord.begin_session().expect("first session");
        assert!(coord.begin_session().is_none());
        assert!(coord.transition(s1, NativeSessionState::Recording, None));
        assert!(!coord.transition(999, NativeSessionState::Error, Some("stale".into())));
        assert_eq!(coord.snapshot().state, NativeSessionState::Recording);
        assert_eq!(coord.begin_stopping(), Some(s1));
        assert_eq!(coord.snapshot().state, NativeSessionState::Stopping);
        assert_eq!(coord.snapshot().session_id, s1);
        assert_eq!(coord.cancel_active(), Some(s1));
        assert!(!coord.is_busy());
        let s2 = coord.begin_session().expect("second session after cancel");
        assert_ne!(s1, s2);
    }
}
