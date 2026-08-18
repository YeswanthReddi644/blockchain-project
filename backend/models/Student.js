const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: [true, "Student ID is required"],
      trim: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Student name is required"],
      trim: true,
    },
    university: {
      type: String,
      required: [true, "University is required"],
      trim: true,
    },
    degree: {
      type: String,
      required: [true, "Degree is required"],
      trim: true,
    },
    course: {
      type: String,
      required: [true, "Course is required"],
      trim: true,
    },
    graduationYear: {
      type: Number,
      required: [true, "Graduation year is required"],
      min: [1950, "Graduation year seems invalid"],
      max: [2100, "Graduation year seems invalid"],
    },
    cgpa: {
      type: Number,
      required: [true, "CGPA is required"],
      min: [0, "CGPA cannot be negative"],
      max: [10, "CGPA cannot exceed 10"],
    },
    certificateId: {
      type: String,
      required: [true, "Certificate ID is required"],
      trim: true,
      unique: true,
      index: true,
    },
    blockchainAddress: {
      type: String,
      required: [true, "Blockchain address is required"],
      trim: true,
    },
    transactionHash: {
      type: String,
      required: [true, "Transaction hash is required"],
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

studentSchema.index({ studentId: 1, certificateId: 1 }, { unique: true });

module.exports = mongoose.model("Student", studentSchema);
