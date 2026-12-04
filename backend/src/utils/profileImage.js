const sharp = require("sharp");

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_DIMENSION = 512;
const MAX_INPUT_PIXELS = 25000000;
const MAX_FRAMES = 120;

const FORMATS = {
    jpeg: {
        extension: "jpg",
        contentType: "image/jpeg"
    },
    png: {
        extension: "png",
        contentType: "image/png"
    },
    webp: {
        extension: "webp",
        contentType: "image/webp"
    },
    gif: {
        extension: "gif",
        contentType: "image/gif"
    }
};

class ProfileImageError extends Error {
    constructor(code) {
        super(code);
        this.name = "ProfileImageError";
        this.code = code;
    }
}

async function processProfileImage(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        throw new ProfileImageError("invalidImage");
    }

    if (buffer.length > MAX_FILE_SIZE) {
        throw new ProfileImageError("imageTooLarge");
    }

    try {
        const options = {
            animated: true,
            limitInputPixels: MAX_INPUT_PIXELS,
            failOn: "warning"
        };

        const metadata = await sharp(
            buffer,
            options
        ).metadata();

        const format = FORMATS[metadata.format];

        if (!format) {
            throw new ProfileImageError(
                "unsupportedImageFormat"
            );
        }

        const frames = metadata.pages ?? 1;
        const frameHeight =
            metadata.pageHeight ?? metadata.height;

        if (
            !metadata.width ||
            !frameHeight ||
            frames < 1 ||
            frames > MAX_FRAMES ||
            metadata.width * frameHeight * frames
                > MAX_INPUT_PIXELS
        ) {
            throw new ProfileImageError(
                "imageDimensionsTooLarge"
            );
        }

        let image = sharp(buffer, options)
            .rotate()
            .resize({
                width: MAX_DIMENSION,
                height: MAX_DIMENSION,
                fit: "inside",
                withoutEnlargement: true
            });

        switch (metadata.format) {
            case "jpeg":
                image = image.jpeg({ quality: 85 });
                break;

            case "png":
                image = image.png({
                    compressionLevel: 9
                });
                break;

            case "webp":
                image = image.webp({ quality: 85 });
                break;

            case "gif":
                image = image.gif();
                break;
        }

        const output = await image.toBuffer();

        if (output.length > MAX_FILE_SIZE) {
            throw new ProfileImageError("imageTooLarge");
        }

        return {
            buffer: output,
            extension: format.extension,
            contentType: format.contentType
        };

    } catch (error) {
        if (error instanceof ProfileImageError) {
            throw error;
        }

        throw new ProfileImageError("invalidImage");
    }
}

module.exports = {
    processProfileImage,
    ProfileImageError,
    MAX_FILE_SIZE
};
