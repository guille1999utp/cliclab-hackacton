-- CreateTable
CREATE TABLE "Bank" (
    "key" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT NOT NULL,
    "prioridad" INTEGER NOT NULL DEFAULT 3,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "emailSenders" TEXT[],
    "smsSenders" TEXT[],
    "smsKeywords" TEXT[],
    "appsAndroid" TEXT[],
    "pideUltimos4" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bank_pkey" PRIMARY KEY ("key")
);

ALTER TABLE "Bank" ENABLE ROW LEVEL SECURITY;
