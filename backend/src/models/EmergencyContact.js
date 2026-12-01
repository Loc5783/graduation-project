import mongoose from 'mongoose';

const contactItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      match: /^[0-9+() -]{8,20}$/
    },
    role: {
      type: String,
      enum: ['FAMILY', 'TECHNICIAN', 'SECURITY', 'FIRE_DEPARTMENT', 'NEIGHBOR', 'OTHER'],
      default: 'FAMILY'
    },
    isPrimary: {
      type: Boolean,
      default: false
    }
  },
  { _id: true }
);

const emergencyContactSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    contacts: {
      type: [contactItemSchema],
      default: []
    }
  },
  {
    collection: 'emergency_contacts',
    timestamps: true
  }
);

export default mongoose.model('EmergencyContact', emergencyContactSchema);
