import { beforeEach } from 'vitest';
import mongoose from 'mongoose';

// Rate-limit state is persistent now, so each independent test needs a fresh budget.
beforeEach(async () => {
  if (mongoose.connection.readyState === 1 && ['smart_home_privacy_test', 'smart_home_security_test'].includes(mongoose.connection.name)) {
    await mongoose.connection.db.collection('authattempts').deleteMany({});
  }
});
