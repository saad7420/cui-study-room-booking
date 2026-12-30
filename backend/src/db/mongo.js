// MongoDB (Mongoose) repository - the database chosen in the paper design.
const mongoose = require('mongoose');

const ACTIVE = ['pending', 'confirmed'];
const { Schema } = mongoose;

const opts = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_d, ret) => { delete ret._id; return ret; },
  },
};

const UserSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  username: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'staff', 'admin'], default: 'student' },
  registrationNo: { type: String, trim: true },
}, opts);

const RoomSchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true },
  building: { type: String, trim: true },
  floor: { type: Number },
  capacity: { type: Number, required: true, min: 1 },
  amenities: [String],
  description: String,
  isActive: { type: Boolean, default: true },
  createdBy: { type: String },
}, opts);

const BookingSchema = new Schema({
  userId: { type: String, required: true, index: true },
  userName: String,
  roomId: { type: String, required: true },
  roomName: String,
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  purpose: String,
  status: { type: String, enum: ['pending', 'confirmed', 'completed', 'cancelled'], default: 'pending' },
  history: [{ _id: false, status: String, at: Date, by: String }],
}, opts);
BookingSchema.index({ roomId: 1, startTime: 1, endTime: 1 });

const User = mongoose.model('User', UserSchema);
const Room = mongoose.model('Room', RoomSchema);
const Booking = mongoose.model('Booking', BookingSchema);

const j = (doc) => (doc ? doc.toJSON() : null);

module.exports = function createMongoRepo(uri) {
  return {
    kind: 'mongodb',
    async connect() { await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 }); },
    async disconnect() { await mongoose.disconnect(); },

    users: {
      async create(d) { return j(await User.create(d)); },
      async findByEmail(email) { return j(await User.findOne({ email })); },
      async findByLogin(login) { return j(await User.findOne({ $or: [{ email: login }, { username: login }] })); },
      async findById(id) { return mongoose.isValidObjectId(id) ? j(await User.findById(id)) : null; },
      async list() { return (await User.find().sort({ createdAt: 1 })).map(j); },
      async setRole(id, role) {
        if (!mongoose.isValidObjectId(id)) return null;
        return j(await User.findByIdAndUpdate(id, { role }, { new: true }));
      },
    },

    rooms: {
      async list() { return (await Room.find().sort({ name: 1 })).map(j); },
      async get(id) { return mongoose.isValidObjectId(id) ? j(await Room.findById(id)) : null; },
      async create(d) { return j(await Room.create(d)); },
      async update(id, patch) {
        if (!mongoose.isValidObjectId(id)) return null;
        return j(await Room.findByIdAndUpdate(id, patch, { new: true, runValidators: true }));
      },
      async remove(id) {
        if (!mongoose.isValidObjectId(id)) return false;
        return !!(await Room.findByIdAndDelete(id));
      },
    },

    bookings: {
      async create(d) { return j(await Booking.create(d)); },
      async get(id) { return mongoose.isValidObjectId(id) ? j(await Booking.findById(id)) : null; },
      async list(filter = {}) {
        const q = {};
        if (filter.userId) q.userId = filter.userId;
        if (filter.roomId) q.roomId = filter.roomId;
        if (filter.status) q.status = filter.status;
        return (await Booking.find(q).sort({ startTime: 1 })).map(j);
      },
      async findOverlap(roomId, start, end) {
        return j(await Booking.findOne({
          roomId, status: { $in: ACTIVE }, startTime: { $lt: end }, endTime: { $gt: start },
        }));
      },
      async activeSlots(roomId, from, to) {
        const rows = await Booking.find({
          roomId, status: { $in: ACTIVE }, startTime: { $lt: to }, endTime: { $gt: from },
        }).sort({ startTime: 1 });
        return rows.map((b) => ({ startTime: b.startTime, endTime: b.endTime, status: b.status }));
      },
      async countActiveFuture(roomId) {
        return Booking.countDocuments({ roomId, status: { $in: ACTIVE }, endTime: { $gt: new Date() } });
      },
      async setStatus(id, status, by) {
        if (!mongoose.isValidObjectId(id)) return null;
        return j(await Booking.findByIdAndUpdate(id, {
          status, $push: { history: { status, at: new Date(), by } },
        }, { new: true }));
      },
    },
  };
};
