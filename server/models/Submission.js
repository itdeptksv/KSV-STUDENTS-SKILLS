const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
    section: { type: String, trim: true, default: 'A' },
    photoFilename: { type: String },
    photoOriginalName: { type: String },
    photoPath: { type: String }, // relative path under uploads/, served statically via /uploads
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

submissionSchema.index({ class: 1, createdAt: -1 });
submissionSchema.index({ student: 1, createdAt: -1 });

module.exports = mongoose.model('Submission', submissionSchema);
