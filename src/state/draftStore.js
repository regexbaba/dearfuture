/**
 * In-memory draft state for the 4-step writing wizard.
 * Content is preserved across back/next navigation and NEVER persisted to
 * localStorage or sent anywhere before the user explicitly encrypts and seals it.
 */

export function createDraftStore() {
  let state = createInitialState();

  function createInitialState() {
    return {
      step: 0, // 0: write, 1: photo, 2: date, 3: preview & confirm
      mode: 'self', // 'self' | 'other'
      recipientName: '',
      senderName: '',
      text: '',
      attachment: null, // { bytes, mimeType, width, height, originalSize, compressedSize, previewUrl }
      unlockDate: '', // YYYY-MM-DD
      reminderEmail: '',
      enableBrowserReminder: false,
      password: '',
      passwordConfirm: '',
    };
  }

  return {
    get() {
      return state;
    },
    patch(updates) {
      state = { ...state, ...updates };
      return state;
    },
    clearAttachment() {
      if (state.attachment?.previewUrl) {
        URL.revokeObjectURL(state.attachment.previewUrl);
      }
      state = { ...state, attachment: null };
      return state;
    },
    reset() {
      if (state.attachment?.previewUrl) {
        URL.revokeObjectURL(state.attachment.previewUrl);
      }
      state = createInitialState();
      return state;
    },
  };
}
