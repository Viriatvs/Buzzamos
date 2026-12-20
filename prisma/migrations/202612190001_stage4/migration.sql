CREATE TABLE "RoomSnapshot" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "state" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "MatchResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "host" TEXT NOT NULL,
    "summary" JSONB NOT NULL,
    "log" JSONB NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "MatchResult_host_endedAt_idx" ON "MatchResult"("host", "endedAt");
CREATE TABLE "Question" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "payload" JSONB NOT NULL
);
