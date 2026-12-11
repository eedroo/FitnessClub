-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'ANSWERED', 'RESOLVED');

-- CreateTable
CREATE TABLE "CoachTicket" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "sessionId" TEXT,
    "text" TEXT NOT NULL,
    "mediaId" TEXT,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "CoachTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachTicketReply" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "text" TEXT,
    "mediaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoachTicketReply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CoachTicket_linkId_status_updatedAt_idx" ON "CoachTicket"("linkId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "CoachTicket_studentId_createdAt_idx" ON "CoachTicket"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "CoachTicketReply_ticketId_createdAt_idx" ON "CoachTicketReply"("ticketId", "createdAt");

-- AddForeignKey
ALTER TABLE "CoachTicket" ADD CONSTRAINT "CoachTicket_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "CoachLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachTicket" ADD CONSTRAINT "CoachTicket_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachTicketReply" ADD CONSTRAINT "CoachTicketReply_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "CoachTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

