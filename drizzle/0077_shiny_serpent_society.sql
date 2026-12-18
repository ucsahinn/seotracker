CREATE TABLE `audit_page_anchors` (
	`audit_id` text NOT NULL,
	`page_id` text NOT NULL,
	`target_url` text NOT NULL,
	`anchor` text NOT NULL,
	PRIMARY KEY(`page_id`, `target_url`),
	FOREIGN KEY (`audit_id`) REFERENCES `audits`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`page_id`) REFERENCES `audit_pages`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `audit_page_anchors_audit_id_idx` ON `audit_page_anchors` (`audit_id`);--> statement-breakpoint
ALTER TABLE `audits` ADD `compared_to_audit_id` text;--> statement-breakpoint
ALTER TABLE `audits` ADD `comparison_compatible` integer;