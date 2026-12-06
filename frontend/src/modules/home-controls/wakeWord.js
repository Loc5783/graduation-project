// Từ đánh thức trợ lý: "Hello Jack". Giữ đồng bộ với backend/src/services/voiceCommandService.js.
// Trình duyệt hay nghe nhầm tên nên khi có lời chào đứng trước thì chấp nhận các biến thể
// (giắc, jac, dắc, jex, dép...). Đứng một mình chỉ nhận tên chuẩn để tránh kích nhầm.
const GREETING = '(?:hello|helo|hallo|alo|hi|hey|chao|oi|e)';
const NAME_LOOSE = '(?:jack|jacky|jac|jak|jach|giac|zac|zack|dac|jex|jeck|jet|dep|seri|siri|tro ly|ai nha)';
const NAME_STRICT = '(?:jack|jacky|jex|seri|siri|tro ly|ai nha)';
const WAKE_RE = new RegExp(`^(?:.* )?(?:${GREETING} ${NAME_LOOSE}|${NAME_STRICT})(?: |$)`);

export const WAKE_PHRASE = 'Hello Jack';

export function normalizeSpeech(text = '') {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Trả về null nếu không có từ đánh thức; ngược lại trả về phần lệnh phía sau (có thể rỗng).
export function matchWakeWord(text = '') {
  const norm = normalizeSpeech(text);
  const m = norm.match(WAKE_RE);
  if (!m) return null;
  return norm.slice(m[0].length).trim();
}
