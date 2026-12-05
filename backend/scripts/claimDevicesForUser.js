// Gán các thiết bị đã cấp mã (npm run devices:provision) cho một tài khoản đã đăng ký,
// thay cho việc nhập từng mã ghép nối trên web. Chỉ dùng cho database phát triển cục bộ.
//
//   npm run devices:claim -- ban@example.com
//
// Đọc mã từ backend/device-pairing-codes*.local.txt (do provisionDevices.js tạo, bị .gitignore chặn)
// và đi qua đúng hàm nhận thiết bị của web (claimDeviceForUser). Thiết bị đã có chủ khác thì bỏ qua.
// Không in mã ghép nối ra màn hình.
import dotenv from 'dotenv';
import { readdir, readFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(backendDir, '.env') });
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import RegisteredDevice from '../src/models/RegisteredDevice.js';
import { claimDeviceForUser } from '../src/services/myDeviceService.js';

async function readPairingCodes() {
  const files = (await readdir(backendDir)).filter((name) => /^device-pairing-codes.*\.local\.txt$/.test(name));
  const codes = new Map();
  for (const name of files.sort()) {
    const lines = (await readFile(path.join(backendDir, name), 'utf8')).split(/\r?\n/);
    for (const line of lines) {
      const [deviceId, code, secret] = line.split('\t');
      if (deviceId && code && secret && /^[A-Z0-9]{6,32}$/i.test(code)) codes.set(code.toUpperCase(), { deviceId, secret });
    }
  }
  return codes;
}

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Cách dùng: npm run devices:claim -- <email đã đăng ký trên web>');
  }
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Thiếu MONGODB_URI trong backend/.env.');

  const codes = await readPairingCodes();
  if (!codes.size) throw new Error('Chưa có file device-pairing-codes*.local.txt. Chạy "npm run devices:provision" trước.');

  await connectDB(uri);
  try {
    if (RegisteredDevice.db.name !== 'smart_home_privacy') {
      throw new Error('Script chỉ chạy trên database phát triển smart_home_privacy.');
    }
    const user = await User.findOne({ email }).select('_id email').lean();
    if (!user) throw new Error(`Chưa có tài khoản ${email}. Đăng ký trên web trước rồi chạy lại.`);

    let claimed = 0;
    for (const [code, { deviceId, secret }] of codes) {
      const result = await claimDeviceForUser(user._id, { code, pairingSecret: secret });
      if (result.ok) {
        claimed += 1;
        console.log(`OK        ${deviceId} (${code})`);
      } else {
        const reason = result.code === 'ALREADY_CLAIMED' ? 'đã có chủ khác, bỏ qua'
          : result.code === 'CLAIM_FAILED' ? 'mã trong file không khớp database' : result.code;
        console.log(`BỎ QUA    ${deviceId} (${code}): ${reason}`);
      }
    }
    console.log(`Xong: ${claimed}/${codes.size} thiết bị thuộc ${email}.`);
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
