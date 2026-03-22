CREATE TABLE `documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`estimateId` varchar(32) NOT NULL,
	`estimateType` enum('install','repair','duct_cleaning','inspection') NOT NULL,
	`customerName` varchar(255),
	`pdfUrl` text NOT NULL,
	`label` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `documents_id` PRIMARY KEY(`id`)
);
