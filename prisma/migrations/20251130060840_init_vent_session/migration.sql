-- CreateTable
CREATE TABLE `VentSession` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `mood` VARCHAR(191) NOT NULL,
    `text` VARCHAR(191) NOT NULL,
    `aiReply` VARCHAR(191) NULL,
    `allowTraining` BOOLEAN NOT NULL DEFAULT false,
    `riskFlag` VARCHAR(191) NOT NULL DEFAULT 'none',
    `ipHash` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
