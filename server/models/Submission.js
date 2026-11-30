const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    filePath: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class' },
    section: { type: String, trim: true, default: 'A' },
    academicYear: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear' },
    month: { type: Number, min: 1, max: 12 },
    batchId: { type: String, trim: true },
    files: [fileSchema],
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

submissionSchema.index({ class: 1, createdAt: -1 });
submissionSchema.index({ student: 1, createdAt: -1 });
submissionSchema.index({ academicYear: 1, month: 1, createdAt: -1 });
submissionSchema.index({ batchId: 1 });

module.exports = mongoose.model('Submission', submissionSchema);
