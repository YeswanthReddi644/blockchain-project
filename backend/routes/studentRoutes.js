const express = require("express");
const Student = require("../models/Student");

const router = express.Router();

const validateStudentPayload = (payload) => {
  const errors = [];

  if (!payload.studentId || !String(payload.studentId).trim()) {
    errors.push("Student ID is required");
  }
  if (!payload.name || !String(payload.name).trim()) {
    errors.push("Student name is required");
  }
  if (!payload.university || !String(payload.university).trim()) {
    errors.push("University is required");
  }
  if (!payload.degree || !String(payload.degree).trim()) {
    errors.push("Degree is required");
  }
  if (!payload.course || !String(payload.course).trim()) {
    errors.push("Course is required");
  }
  if (!payload.graduationYear || Number(payload.graduationYear) < 1950 || Number(payload.graduationYear) > 2100) {
    errors.push("Graduation year is invalid");
  }
  if (payload.cgpa === undefined || payload.cgpa === null || Number(payload.cgpa) < 0 || Number(payload.cgpa) > 10) {
    errors.push("CGPA must be between 0 and 10");
  }
  if (!payload.certificateId || !String(payload.certificateId).trim()) {
    errors.push("Certificate ID is required");
  }
  if (!payload.blockchainAddress || !String(payload.blockchainAddress).trim()) {
    errors.push("Blockchain address is required");
  }
  if (!payload.transactionHash || !String(payload.transactionHash).trim()) {
    errors.push("Transaction hash is required");
  }

  return errors;
};

router.post("/", async (req, res) => {
  try {
    const payload = req.body || {};
    const errors = validateStudentPayload(payload);

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors,
      });
    }

    const studentData = {
      studentId: String(payload.studentId).trim(),
      name: String(payload.name).trim(),
      university: String(payload.university).trim(),
      degree: String(payload.degree).trim(),
      course: String(payload.course).trim(),
      graduationYear: Number(payload.graduationYear),
      cgpa: Number(payload.cgpa),
      certificateId: String(payload.certificateId).trim(),
      blockchainAddress: String(payload.blockchainAddress).trim(),
      transactionHash: String(payload.transactionHash).trim(),
    };

    const duplicateStudentId = await Student.findOne({ studentId: studentData.studentId });
    if (duplicateStudentId) {
      return res.status(409).json({
        success: false,
        message: "Duplicate student ID",
      });
    }

    const duplicateCertificateId = await Student.findOne({ certificateId: studentData.certificateId });
    if (duplicateCertificateId) {
      return res.status(409).json({
        success: false,
        message: "Duplicate certificate ID",
      });
    }

    const student = await Student.create(studentData);

    return res.status(201).json({
      success: true,
      message: "Student record saved successfully",
      data: student,
    });
  } catch (error) {
    console.error("POST /api/students error:", error);

    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Duplicate student or certificate ID",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to save student record",
      error: error.message,
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const students = await Student.find().sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: students.length,
      data: students,
    });
  } catch (error) {
    console.error("GET /api/students error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch students",
      error: error.message,
    });
  }
});

router.get("/certificate/:certificateId", async (req, res) => {
  try {
    const { certificateId } = req.params;
    const student = await Student.findOne({ certificateId: String(certificateId).trim() });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found by certificate ID",
      });
    }

    return res.json({
      success: true,
      data: student,
    });
  } catch (error) {
    console.error("GET /api/students/certificate/:certificateId error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student by certificate ID",
      error: error.message,
    });
  }
});

router.get("/:studentId", async (req, res) => {
  try {
    const { studentId } = req.params;
    const student = await Student.findOne({ studentId: String(studentId).trim() });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    return res.json({
      success: true,
      data: student,
    });
  } catch (error) {
    console.error("GET /api/students/:studentId error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student",
      error: error.message,
    });
  }
});

router.put("/:studentId", async (req, res) => {
  try {
    const { studentId } = req.params;
    const payload = req.body || {};
    const errors = validateStudentPayload(payload);

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors,
      });
    }

    const updated = await Student.findOneAndUpdate(
      { studentId: String(studentId).trim() },
      {
        $set: {
          name: String(payload.name).trim(),
          university: String(payload.university).trim(),
          degree: String(payload.degree).trim(),
          course: String(payload.course).trim(),
          graduationYear: Number(payload.graduationYear),
          cgpa: Number(payload.cgpa),
          certificateId: String(payload.certificateId).trim(),
          blockchainAddress: String(payload.blockchainAddress).trim(),
          transactionHash: String(payload.transactionHash).trim(),
        },
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    return res.json({
      success: true,
      message: "Student updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("PUT /api/students/:studentId error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update student",
      error: error.message,
    });
  }
});

router.delete("/:studentId", async (req, res) => {
  try {
    const { studentId } = req.params;
    const deleted = await Student.findOneAndDelete({ studentId: String(studentId).trim() });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    return res.json({
      success: true,
      message: "Student deleted successfully",
      data: deleted,
    });
  } catch (error) {
    console.error("DELETE /api/students/:studentId error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete student",
      error: error.message,
    });
  }
});

module.exports = router;
