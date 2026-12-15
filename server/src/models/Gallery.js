import mongoose from 'mongoose';

export const GALLERY_CATEGORIES = [
  'Exterior',
  'Interior Hall',
  'Stage',
  'Rooms',
  'Kitchen',
  'Lawn and Garden',
  'Furniture',
  'Decoration',
  'Other',
];

const gallerySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Image title is required.'],
      trim: true,
      maxlength: 120,
    },
    caption: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    altText: {
      type: String,
      default: '',
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      enum: GALLERY_CATEGORIES,
      required: [true, 'Gallery category is required.'],
    },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required.'],
      trim: true,
    },
    publicId: {
      type: String,
      default: null,
      trim: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'gallery',
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

gallerySchema.index({ category: 1, isActive: 1, displayOrder: 1 });
gallerySchema.index({ isFeatured: 1, isActive: 1 });

export const Gallery =
  mongoose.models.Gallery || mongoose.model('Gallery', gallerySchema);
