/**
 * Complaint Registration Frontend
 * Submits complaints to the backend dummy API at:
 *   POST http://localhost:3000/api/complaints
 *
 * To use a real backend, update API_BASE_URL below.
 */

const API_BASE_URL = 'http://localhost:3000'; // <-- change if your backend runs on a different port

/* ─── DOM references ─────────────────────────────────────────────────────── */
const form           = document.getElementById('complaint-form');
const submitBtn      = document.getElementById('submit-btn');
const successBanner  = document.getElementById('success-banner');
const charCountEl    = document.getElementById('char-count');
const charCounter    = document.querySelector('.char-counter');
const complaintIdEl  = document.getElementById('complaint-id-display');
const toast          = document.getElementById('toast');
const followupGroup  = document.getElementById('group-followup');
const followupText   = document.getElementById('followup-question-text');
const followupAnswer = document.getElementById('followup-answer');

let isFollowupStage = false;
let currentFollowupQuestion = '';

/* ─── Field config ───────────────────────────────────────────────────────── */
const FIELDS = {
  name: {
    validate: (v) => {
      if (!v) return 'Full name is required.';
      if (v.length < 2) return 'Name must be at least 2 characters.';
      if (!/^[a-zA-Z\s'.'-]+$/.test(v)) return 'Name can only contain letters and spaces.';
      return '';
    },
  },
  city: {
    validate: (v) => {
      if (!v) return 'City is required.';
      if (v.length < 2) return 'City name must be at least 2 characters.';
      return '';
    },
  },
  mobile: {
    validate: (v) => {
      if (!v) return 'Mobile number is required.';
      const cleaned = v.replace(/[\s\-()]/g, '');
      if (!/^[0-9+]{10,15}$/.test(cleaned)) return 'Enter a valid mobile number (10–15 digits).';
      return '';
    },
  },
  complaint: {
    validate: (v) => {
      if (!v) return 'Please describe your complaint.';
      if (v.length < 20) return 'Complaint must be at least 20 characters.';
      if (v.length > 500) return 'Complaint cannot exceed 500 characters.';
      return '';
    },
  },
};

/* ─── Helpers ────────────────────────────────────────────────────────────── */

/** Trim & return field value */
function getValue(fieldName) {
  return document.getElementById(fieldName).value.trim();
}

/** Show or clear a field error */
function setFieldError(fieldName, message) {
  const group = document.getElementById(`group-${fieldName}`);
  const errEl = document.getElementById(`error-${fieldName}`);

  if (message) {
    group.classList.add('has-error');
    group.classList.remove('is-valid');
    errEl.textContent = `⚠ ${message}`;
    errEl.classList.add('visible');
  } else {
    group.classList.remove('has-error');
    group.classList.add('is-valid');
    errEl.textContent = '';
    errEl.classList.remove('visible');
  }
}

/** Validate all fields; returns true if form is valid */
function validateAll() {
  let valid = true;
  for (const [name, config] of Object.entries(FIELDS)) {
    const error = config.validate(getValue(name));
    setFieldError(name, error);
    if (error) valid = false;
  }
  return valid;
}

/** Show a toast notification */
let toastTimer;
function showToast(message, type = 'info') {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3500);
}

/** Generate a unique complaint ID (used as fallback if API doesn't return one) */
function generateId() {
  const ts   = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `CMP-${ts}-${rand}`;
}

/** Set submit button loading state */
function setLoading(loading) {
  submitBtn.disabled = loading;
  submitBtn.classList.toggle('loading', loading);
}

/* ─── Character counter for textarea ─────────────────────────────────────── */
document.getElementById('complaint').addEventListener('input', function () {
  const len = this.value.length;
  charCountEl.textContent = len;

  charCounter.classList.remove('warning', 'limit');
  if (len > 500) {
    charCounter.classList.add('limit');
  } else if (len > 400) {
    charCounter.classList.add('warning');
  }
});

/* ─── Real-time validation on blur ──────────────────────────────────────── */
Object.keys(FIELDS).forEach((name) => {
  const el = document.getElementById(name);
  el.addEventListener('blur', () => {
    const error = FIELDS[name].validate(getValue(name));
    setFieldError(name, error);
  });
  // Clear error on input after it was shown
  el.addEventListener('input', () => {
    const group = document.getElementById(`group-${name}`);
    if (group.classList.contains('has-error')) {
      const error = FIELDS[name].validate(getValue(name));
      setFieldError(name, error);
    }
  });
});

/* ─── Form submission ────────────────────────────────────────────────────── */
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  // Validate
  if (!validateAll()) {
    showToast('Please fix the errors above before submitting.', 'error');
    return;
  }

  const payload = {
    name:      getValue('name'),
    city:      getValue('city'),
    mobile:    getValue('mobile'),
    complaint: getValue('complaint'),
    timestamp: new Date().toISOString(),
  };

  // --- Step 1: AI Follow-up Generation ---
  if (!isFollowupStage) {
    setLoading(true);
    try {
      const aiResponse = await fetch(`${API_BASE_URL}/api/ai/generate-follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ complaint: payload.complaint }),
      });

      if (!aiResponse.ok) throw new Error('AI generation failed');

      const aiData = await aiResponse.json();
      currentFollowupQuestion = aiData.followUpQuestion;

      // Show follow-up field
      followupText.textContent = currentFollowupQuestion;
      followupGroup.hidden = false;
      followupGroup.classList.add('fade-in');
      followupAnswer.focus();

      // Change button text
      submitBtn.querySelector('.btn-text').textContent = 'Confirm & Submit';
      isFollowupStage = true;

      showToast('AI generated a follow-up question for you.', 'info');
    } catch (err) {
      console.warn('[AI] Could not generate follow-up:', err);
      // Fallback: Skip follow-up and submit directly if AI fails
      await finalSubmit(payload);
    } finally {
      setLoading(false);
    }
    return;
  }

  // --- Step 2: Final Submission ---
  payload.follow_up_question = currentFollowupQuestion;
  payload.follow_up_answer   = followupAnswer.value.trim();

  await finalSubmit(payload);
});

async function finalSubmit(payload) {
  setLoading(true);
  try {
    const response = await fetch(`${API_BASE_URL}/api/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.message || `Server error: ${response.status}`);
    }

    const data = await response.json();
    const complaintId = data.id || data.complaintId || generateId();

    showSuccessBanner(complaintId);
    showToast('Complaint submitted successfully! ✓', 'success');

    // Reset state
    isFollowupStage = false;
    followupGroup.hidden = true;
    submitBtn.querySelector('.btn-text').textContent = 'Submit Complaint';

  } catch (err) {
    console.error('[ComplaintHub] Submission failed:', err);

    const stored = JSON.parse(localStorage.getItem('complaints') || '[]');
    const localId = generateId();
    stored.push({ id: localId, ...payload });
    localStorage.setItem('complaints', JSON.stringify(stored));

    showSuccessBanner(localId + ' (offline)');
    showToast('Saved locally — server unavailable.', 'error');
  } finally {
    setLoading(false);
  }
}

/* ─── Show inline success banner (permanent until page refresh) ────────── */
function showSuccessBanner(complaintId) {
  // Set the complaint ID text
  complaintIdEl.textContent = complaintId;

  // Re-trigger the slide-in animation by toggling hidden
  successBanner.hidden = true;
  void successBanner.offsetWidth; // force reflow
  successBanner.hidden = false;

  // Banner stays visible until the user manually refreshes the page.
  // No form reset. No auto-hide.
}
