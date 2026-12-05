// Bật replica set 1 node cho MongoDB cài trên máy (chức năng xử lý sự cố dùng transaction,
// MongoDB chạy đơn lẻ sẽ báo "Transaction numbers are only allowed on a replica set member").
//
// Trước khi chạy: thêm vào mongod.cfg (PowerShell quyền admin, ví dụ
// C:\Program Files\MongoDB\Server\8.x\bin\mongod.cfg) rồi Restart-Service MongoDB:
//   replication:
//     replSetName: rs0
//
//   npm run db:replset
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env') });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_home_privacy';
  if (uri.startsWith('mongodb+srv://')) {
    console.log('MongoDB Atlas đã là replica set, không cần làm gì.');
    return;
  }
  const url = new URL(uri);
  const host = url.host.split(',')[0];
  url.pathname = '/admin';
  url.search = '?directConnection=true';
  const conn = await mongoose.createConnection(url.toString(), { serverSelectionTimeoutMS: 5000 }).asPromise();
  try {
    const admin = conn.db.admin();
    try {
      const status = await admin.command({ replSetGetStatus: 1 });
      console.log(`Đã là replica set "${status.set}". Không cần làm gì.`);
      return;
    } catch (error) {
      if (error.code === 76 || error.codeName === 'NoReplicationEnabled') {
        throw new Error('MongoDB đang chạy đơn lẻ. Thêm hai dòng "replication:" và "  replSetName: rs0" vào cuối ' +
          'mongod.cfg, chạy Restart-Service MongoDB (PowerShell quyền admin) rồi chạy lại lệnh này.');
      }
      if (error.code !== 94 && error.codeName !== 'NotYetInitialized') throw error;
    }

    const setName = process.env.MONGO_REPLSET_NAME || 'rs0';
    await admin.command({ replSetInitiate: { _id: setName, members: [{ _id: 0, host }] } });
    for (let i = 0; i < 30; i += 1) {
      const status = await admin.command({ replSetGetStatus: 1 }).catch(() => null);
      if (status?.myState === 1) {
        console.log(`Đã bật replica set "${setName}" (${host}). Khởi động lại backend.`);
        return;
      }
      await sleep(1000);
    }
    throw new Error('Đã gửi lệnh khởi tạo nhưng MongoDB chưa thành PRIMARY sau 30 giây.');
  } finally {
    await conn.close();
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
