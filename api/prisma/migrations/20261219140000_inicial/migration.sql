-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'CASHIER');

-- CreateEnum
CREATE TYPE "NoticeChannel" AS ENUM ('EMAIL', 'SMS', 'PUSH', 'SIMULATED');

-- CreateEnum
CREATE TYPE "NoticeKind" AS ENUM ('INCOME_RECEIVED', 'STATEMENT_OR_BILL', 'OUTGOING', 'SECURITY_OR_CODE', 'MARKETING', 'OTHER');

-- CreateEnum
CREATE TYPE "NoticeStatus" AS ENUM ('UNMATCHED', 'MATCHED', 'IGNORED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('VERIFIED', 'PENDING', 'NOT_FOUND');

-- CreateEnum
CREATE TYPE "PaymentOrigin" AS ENUM ('WHATSAPP', 'BANK', 'MANUAL');

-- CreateEnum
CREATE TYPE "SuspiciousKind" AS ENUM ('DUPLICATE', 'NOT_FOUND', 'TAMPERED', 'WRONG_DESTINATION');

-- CreateEnum
CREATE TYPE "SuspiciousStatus" AS ENUM ('OPEN', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "SuspiciousChannel" AS ENUM ('WHATSAPP', 'ENGINE');

-- CreateEnum
CREATE TYPE "DuplicateMatch" AS ENUM ('EXACT_FILE', 'SAME_REFERENCE', 'SAME_PAYMENT');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Business" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "holderName" TEXT,
    "gmailEmail" TEXT,
    "gmailLastSyncAt" TIMESTAMP(3),
    "gmailCursorAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReceivingAccount" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "bankKey" TEXT NOT NULL,
    "last4" TEXT,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceivingAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'CASHIER',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankNotice" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "channel" "NoticeChannel" NOT NULL,
    "deviceId" TEXT,
    "providerId" TEXT NOT NULL,
    "bankKey" TEXT,
    "isIncome" BOOLEAN NOT NULL DEFAULT false,
    "kind" "NoticeKind" NOT NULL DEFAULT 'OTHER',
    "amount" DECIMAL(14,2),
    "occurredAt" TIMESTAMP(3),
    "occurredAtStated" BOOLEAN NOT NULL DEFAULT false,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "payerName" TEXT,
    "reference" TEXT,
    "accountLast4" TEXT,
    "excerpt" TEXT NOT NULL DEFAULT '',
    "extractedBy" TEXT NOT NULL DEFAULT 'regex',
    "status" "NoticeStatus" NOT NULL DEFAULT 'UNMATCHED',
    "paymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "lastEventAt" TIMESTAMP(3),
    "lastTestAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PairingCode" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PairingCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "origin" "PaymentOrigin" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "payerName" TEXT,
    "reference" TEXT,
    "bankLabel" TEXT,
    "accountLabel" TEXT,
    "destinationLast4" TEXT,
    "receiptSha256" TEXT,
    "receiptPath" TEXT,
    "minutePrecise" BOOLEAN NOT NULL DEFAULT false,
    "reportedByPhone" TEXT,
    "reportedByName" TEXT,
    "waMessageId" TEXT,
    "pendingNotifiedAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SuspiciousAttempt" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "kind" "SuspiciousKind" NOT NULL,
    "status" "SuspiciousStatus" NOT NULL DEFAULT 'OPEN',
    "channel" "SuspiciousChannel" NOT NULL,
    "duplicateMatch" "DuplicateMatch",
    "amount" DECIMAL(14,2),
    "payerName" TEXT,
    "reference" TEXT,
    "bankLabel" TEXT,
    "occurredAt" TIMESTAMP(3),
    "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reportedByPhone" TEXT,
    "reportedByName" TEXT,
    "originalPaymentId" TEXT,
    "paymentId" TEXT,
    "receiptPath" TEXT,
    "reason" TEXT NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "resolutionNote" TEXT,

    CONSTRAINT "SuspiciousAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Business_ownerId_key" ON "Business"("ownerId");

-- CreateIndex
CREATE INDEX "ReceivingAccount_businessId_idx" ON "ReceivingAccount"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "Member_phone_key" ON "Member"("phone");

-- CreateIndex
CREATE INDEX "Member_businessId_idx" ON "Member"("businessId");

-- CreateIndex
CREATE INDEX "BankNotice_businessId_receivedAt_idx" ON "BankNotice"("businessId", "receivedAt" DESC);

-- CreateIndex
CREATE INDEX "BankNotice_businessId_status_amount_idx" ON "BankNotice"("businessId", "status", "amount");

-- CreateIndex
CREATE INDEX "BankNotice_paymentId_idx" ON "BankNotice"("paymentId");

-- CreateIndex
CREATE INDEX "BankNotice_deviceId_idx" ON "BankNotice"("deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "BankNotice_businessId_providerId_key" ON "BankNotice"("businessId", "providerId");

-- CreateIndex
CREATE UNIQUE INDEX "Device_tokenHash_key" ON "Device"("tokenHash");

-- CreateIndex
CREATE INDEX "Device_businessId_idx" ON "Device"("businessId");

-- CreateIndex
CREATE INDEX "PairingCode_code_idx" ON "PairingCode"("code");

-- CreateIndex
CREATE INDEX "PairingCode_businessId_idx" ON "PairingCode"("businessId");

-- CreateIndex
CREATE INDEX "Payment_businessId_occurredAt_idx" ON "Payment"("businessId", "occurredAt" DESC);

-- CreateIndex
CREATE INDEX "Payment_businessId_status_amount_idx" ON "Payment"("businessId", "status", "amount");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_businessId_receiptSha256_key" ON "Payment"("businessId", "receiptSha256");

-- CreateIndex
CREATE INDEX "SuspiciousAttempt_businessId_status_attemptedAt_idx" ON "SuspiciousAttempt"("businessId", "status", "attemptedAt" DESC);

-- CreateIndex
CREATE INDEX "SuspiciousAttempt_paymentId_idx" ON "SuspiciousAttempt"("paymentId");

-- CreateIndex
CREATE INDEX "SuspiciousAttempt_originalPaymentId_idx" ON "SuspiciousAttempt"("originalPaymentId");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Business" ADD CONSTRAINT "Business_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivingAccount" ADD CONSTRAINT "ReceivingAccount_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankNotice" ADD CONSTRAINT "BankNotice_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankNotice" ADD CONSTRAINT "BankNotice_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankNotice" ADD CONSTRAINT "BankNotice_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairingCode" ADD CONSTRAINT "PairingCode_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuspiciousAttempt" ADD CONSTRAINT "SuspiciousAttempt_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuspiciousAttempt" ADD CONSTRAINT "SuspiciousAttempt_originalPaymentId_fkey" FOREIGN KEY ("originalPaymentId") REFERENCES "Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuspiciousAttempt" ADD CONSTRAINT "SuspiciousAttempt_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Supabase publica el esquema "public" en su API REST. Con RLS encendido y sin políticas,
-- la llave anónima no puede leer nada; Prisma entra como dueño de las tablas y no se ve afectado.
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "verification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Business" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReceivingAccount" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Member" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BankNotice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Device" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PairingCode" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SuspiciousAttempt" ENABLE ROW LEVEL SECURITY;
