import fs from "fs/promises";
import path from "path";

import { privateUploadDir, publicProductImageDir } from "../middleware/uploadMiddleware.js";
import {
    buildUploadedAsset,
    createCloudinaryConfigurationError,
    deleteLocalFile,
    isCloudinaryConfigured,
    uploadToCloudinary,
} from "../services/uploadService.js";

const signatureChecks = {
    "image/jpeg": (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
    "image/png": (buffer) =>
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a,
    "image/webp": (buffer) =>
        buffer.length >= 12 &&
        buffer.slice(0, 4).toString("ascii") === "RIFF" &&
        buffer.slice(8, 12).toString("ascii") === "WEBP",
    "application/pdf": (buffer) => buffer.length >= 4 && buffer.slice(0, 4).toString("ascii") === "%PDF",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": (buffer) =>
        buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": (buffer) =>
        buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b,
};

const getAuthenticatedUserId = (req) => String(req.user?._id || req.user?.id || req.user?.userId || "");

const createUploadValidationError = (message) => {
    const error = new Error(message);
    error.status = 400;
    return error;
};

const validateUploadedFileSignature = async (file) => {
    const check = signatureChecks[file?.mimetype];

    if (!check) {
        throw createUploadValidationError("Unsupported file type");
    }

    const handle = await fs.open(file.path, "r");

    try {
        const buffer = Buffer.alloc(16);
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
        if (!check(buffer.subarray(0, bytesRead))) {
            throw createUploadValidationError("Uploaded file content does not match its declared file type");
        }
    } finally {
        await handle.close();
    }
};

const buildLocalFallbackUrl = (req, documentType) => {
    if (documentType === "product-image") {
        return `/api/uploads/product-images/${encodeURIComponent(req.file.filename)}`;
    }

    return `/api/uploads/files/${encodeURIComponent(getAuthenticatedUserId(req))}/${encodeURIComponent(documentType)}/${encodeURIComponent(req.file.filename)}`;
};

const handleUpload = (documentType) => async (req, res, next) => {
    try {
        if (!req.file) {
            res.status(400);
            throw new Error("File is required");
        }

        await validateUploadedFileSignature(req.file);

        const cloudinaryResult = await uploadToCloudinary(
            req.file.path,
            `tradeai/${documentType}`,
        );

        if (cloudinaryResult) {
            await deleteLocalFile(req.file.path);
        }

        if (process.env.NODE_ENV === "production" && !cloudinaryResult) {
            throw createCloudinaryConfigurationError();
        }

        const asset = cloudinaryResult
            ? buildUploadedAsset({ ...cloudinaryResult, mimetype: req.file.mimetype, size: req.file.size })
            : buildUploadedAsset(req.file, buildLocalFallbackUrl(req, documentType));

        res.status(201).json({
            ...asset,
            documentType,
            storage: isCloudinaryConfigured() ? "cloudinary" : "local",
        });
    } catch (error) {
        if (req.file?.path) {
            await deleteLocalFile(req.file.path);
        }
        next(error);
    }
};

const resolveInside = (baseDir, ...segments) => {
    const resolved = path.resolve(baseDir, ...segments);
    const base = path.resolve(baseDir);

    return resolved.startsWith(`${base}${path.sep}`) ? resolved : "";
};

const serveLocalProductImage = async (req, res, next) => {
    try {
        const filePath = resolveInside(publicProductImageDir, req.params.filename);
        if (!filePath) {
            res.status(400);
            throw new Error("Invalid upload path");
        }

        res.sendFile(filePath);
    } catch (error) {
        next(error);
    }
};

const serveLocalPrivateUpload = async (req, res, next) => {
    try {
        const requesterId = getAuthenticatedUserId(req);
        const { ownerId, documentType, filename } = req.params;

        if (req.user?.role !== "admin" && ownerId !== requesterId) {
            res.status(403);
            throw new Error("You do not have permission to access this uploaded file");
        }

        const filePath = resolveInside(privateUploadDir, ownerId, documentType, filename);
        if (!filePath) {
            res.status(400);
            throw new Error("Invalid upload path");
        }

        res.sendFile(filePath);
    } catch (error) {
        next(error);
    }
};

const uploadProductImage = handleUpload("product-image");
const uploadCertificate = handleUpload("certificate");
const uploadCatalog = handleUpload("catalog");
const uploadInvoice = handleUpload("invoice");

export {
    serveLocalPrivateUpload,
    serveLocalProductImage,
    uploadCatalog,
    uploadCertificate,
    uploadInvoice,
    uploadProductImage,
};
