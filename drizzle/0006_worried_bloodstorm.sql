CREATE TABLE `blueprint_analyses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`shareId` varchar(32) NOT NULL,
	`userId` int,
	`filename` varchar(512) NOT NULL,
	`pdfUrl` text NOT NULL,
	`status` varchar(32) DEFAULT 'uploading',
	`totalPages` int DEFAULT 0,
	`totalTiles` int DEFAULT 0,
	`processedTiles` int DEFAULT 0,
	`report` json,
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `blueprint_analyses_id` PRIMARY KEY(`id`),
	CONSTRAINT `blueprint_analyses_shareId_unique` UNIQUE(`shareId`)
);
--> statement-breakpoint
CREATE TABLE `blueprint_tiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`analysisId` int NOT NULL,
	`pageNum` int NOT NULL,
	`tileRow` int NOT NULL,
	`tileCol` int NOT NULL,
	`imageUrl` text NOT NULL,
	`analysisText` text,
	`status` varchar(32) DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `blueprint_tiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `chat_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` varchar(32) NOT NULL,
	`role` varchar(16) NOT NULL,
	`content` text NOT NULL,
	`toolCalls` json,
	`toolResults` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `chat_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `doc_drafts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`shareId` varchar(32) NOT NULL,
	`userId` int,
	`docType` enum('replacement','duct_cleaning','hail_damage','new_construction') NOT NULL,
	`customerName` varchar(255),
	`customerAddress` text,
	`customerPhone` varchar(32),
	`customerEmail` varchar(320),
	`formData` json,
	`status` varchar(32) DEFAULT 'draft',
	`pdfUrl` text,
	`label` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `doc_drafts_id` PRIMARY KEY(`id`),
	CONSTRAINT `doc_drafts_shareId_unique` UNIQUE(`shareId`)
);
