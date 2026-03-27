# Polar Air Estimate Builder - TODO

- [x] Parse pricebook XLSX data into JSON catalog with tier classification
- [x] Upload logo to CDN and configure branding
- [x] Set up database schema for estimates and customers
- [x] Build pricing engine with exact formula (equipment + 9% tax + labor + surcharges + additional labor, divide by 0.60)
- [x] Build data plate photo upload with OpenAI Vision API integration
- [x] Build equipment selector (system type, tonnage, efficiency tier)
- [x] Build Good/Better/Best presentation with three columns
- [x] Build installation details form (install type, add-ons, additional labor, weekend toggle)
- [x] Implement 25C tax credit auto-detection
- [x] Calculate monthly financing estimate (12-year term, 9.9% APR)
- [x] Build professional PDF estimate generation with Polar Air branding
- [x] Build shareable estimate URL for customer viewing
- [x] Build financing link placeholder
- [x] Mobile-first responsive design
- [x] Professional polish and Polar Air branding throughout
- [x] Configure global styles with Polar Air brand colors
- [x] Write vitest tests for pricing engine
- [x] Rewrite PDF template to match Blake's exact estimate format (header, PREPARED FOR/PROJECT, EQUIPMENT OPTIONS 3-col, SCOPE OF WORK, WARRANTY, EXCLUSIONS, TERMS, signatures, footer)
- [x] Add owner info (Blake Ferrin, 1710 E Germann Rd, blake@polarservicesaz.com) to PDF template
- [x] Add scope of work section to PDF with standard HVAC install items
- [x] Add warranty, exclusions, terms & conditions sections to PDF
- [x] Add selected option checkboxes and dual signature lines to PDF
- [x] Remove auth wall from Home page (no login redirect)
- [x] Remove auth wall from NewEstimate page (no login redirect)
- [x] Remove auth wall from EstimateView page
- [x] Switch all backend procedures from protectedProcedure to publicProcedure
- [x] Remove userId requirement from estimates (store without user association)
- [x] Update database schema to make userId nullable
- [x] Add customer info photo scan (work order/invoice) with AI extraction on Customer step
- [x] Fix mobile file input to allow gallery uploads (remove capture attribute, add multiple input options)
- [x] Fix data plate photo input for same mobile gallery issue
- [x] Configure Blake's OpenAI API key via webdev_request_secrets
- [x] Multi-photo upload on System Info step (batch upload indoor/outdoor data plates, attic, ductwork, electrical panel photos)
- [x] AI smart analysis from all photos together (extract equipment info + detect site conditions + auto-suggest add-ons)
- [x] Intelligent follow-up questions UI based on AI analysis (tight attic, ductwork condition, plenum, system preferences, thermostat)
- [x] Feed follow-up question answers into equipment selection and pricing
- [x] Richer equipment descriptions in Good/Better/Best cards (SEER2 meaning, staging benefits, refrigerant future-proofing, noise levels, tax credit details, selling points)
- [x] Richer equipment descriptions in PDF estimate output
- [x] Richer equipment descriptions in customer-facing estimate view
- [x] Rewrite PDF template to match Ceramis format (per-option full sections with component detail tables)
- [x] Add descriptive paragraphs for each Good/Better/Best option in PDF
- [x] Add warranty callout box in PDF
- [x] Add Installation Details (What's Included / What's Not Included) in PDF
- [x] Add Next Steps callout box with CTA in PDF
- [x] Update CustomerEstimate page with richer per-option display matching Ceramis format
- [x] Update EstimateView page with richer option details
- [x] Update review step pricing cards with richer descriptions and component details
- [x] Fix mobile photo upload bug on System Info step — file input not registering selected files, count stays at 0
- [x] Fix API mutation error "The string did not match the expected pattern" on /new page
- [x] Debug and fix AI site analysis failure (OpenAI API call in siteAnalysis endpoint)
- [x] Replace financing section with monthly payment range (5-12yr, 7-15% APR) instead of direct link
- [x] Add "Financing available — ask us about monthly payment options" text
- [x] Remove direct financing link/button from all pages
- [x] Add financing disclaimer "Payment estimates are approximate. Actual terms depend on credit approval."
- [x] Update financing display in PDF template
- [x] Update financing display in CustomerEstimate page
- [x] Update financing display in EstimateView page
- [x] Update financing display in NewEstimate review step
- [x] Create inspection reports database table (schema migration)
- [x] Build inspection report backend router (CRUD, AI analysis, PDF generation)
- [x] Build inspection report AI photo analysis endpoint (condition detection)
- [x] Build inspection report PDF template with Polar Air branding
- [x] Build inspection report wizard frontend page (customer info, system info, condition ratings, photos)
- [x] Add AI-generated analysis and recommendations based on ratings and system age
- [x] Add photo upload capability for inspection documentation
- [x] Update Home dashboard with dual paths: New Inspection Report + New Estimate
- [x] Add "Generate Replacement Estimate" bridge from completed report to estimate wizard
- [x] Carry over customer info, system specs, and detected conditions from report to estimate
- [x] Add delete endpoint for estimates with confirmation
- [x] Add delete endpoint for inspection reports with confirmation
- [x] Add delete buttons on estimate cards in dashboard (trash icon with confirmation dialog)
- [x] Add delete buttons on inspection report cards in dashboard
- [x] Add status field to estimates schema (Draft, Sent, Accepted, Declined)
- [x] Add status badges on estimate cards in dashboard
- [x] Add status update buttons on EstimateView page (Mark as Sent/Accepted/Declined)
- [x] Build AI chat editor backend endpoint (GPT-4o via Blake's OpenAI key)
- [x] Build AI chat editor UI component with estimate context
- [x] Integrate AI chat editor at end of NewEstimate wizard (after review step)
- [x] Integrate AI chat editor on EstimateView page (Edit with AI button)
- [x] AI chat should accept natural language requests to modify estimate data
- [x] AI chat should update estimate and show refreshed version after changes
- [x] Convert Excel equipment catalog to JSON data module (353 items, 7 categories, SKU price resolution)
- [x] Build install pricebook data module (4 install types, 26 add-ons, material packages)
- [x] Build repair pricebook data module (267 items, 30 categories)
- [x] Rewrite pricing engine with exact formula: equipment + 9% tax + labor ($185/hr crew rate) + materials ($202 or $265) + add-ons, divide by 0.60
- [x] Implement Good/Better/Best auto-selection from real catalog tiers (entry/mid/premium by SEER2)
- [x] Update equipment selector to use real catalog data (filter by category, system type, tonnage)
- [x] Update add-ons section with all 26 real add-on items from install pricebook
- [x] AI auto-suggest add-ons based on photo analysis (tight attic, bad ductwork, etc.)
- [x] Add repair estimate capability with repair pricebook item selection
- [x] Update pricing display and PDF generation to use new pricing structure
- [x] Write tests for new pricing engine with real data
- [x] Filter equipment catalog to A2L refrigerants only (R-454B and R-32) — exclude all R-410A equipment
- [x] Exclude all Day & Night equipment — AC Pro brand only
- [x] Build duct cleaning pricing engine with base prices per system count and modifiers
- [x] Create duct cleaning database table and schema migration
- [x] Build duct cleaning backend endpoints (create, list, get, delete, PDF generation)
- [x] Build duct cleaning wizard frontend (customer info, property details, pricing review)
- [x] Build duct cleaning PDF template with Polar Air branding and conditional disclaimer
- [x] Add Duct Cleaning option to home dashboard alongside Install and Repair
- [x] Implement auto-recommend logic (post-mold → Better/Best, never cleaned + pets → Better)
- [x] Implement conditional price disclaimer (remote vs on-site/photos)
- [x] Write tests for duct cleaning pricing engine
- [x] Fix repair pricebook showing no items (should have 267 items across 30 categories)
- [x] Add AI invoice/photo scanner for customer info to Repair estimate flow
- [x] Add AI invoice/photo scanner for customer info to Duct Cleaning estimate flow
- [x] Fix repair pricebook require() bug (ES modules — use static import instead)
- [x] Build reusable CustomerInfoScanner component (broad AI prompt for any document type)
- [x] Scanner supports: invoices, work orders, text screenshots, email screenshots, Housecall Pro screenshots, any image with customer info
- [x] Prominent scanner UI: camera icon button, clear label, helper subtitle, visually stands out
- [x] Integrate scanner into Repair estimate customer info step
- [x] Integrate scanner into Duct Cleaning estimate customer info step
- [x] Update Install estimate scanner to match new prominent UI style
- [x] Build AI repair analysis backend endpoint (photos + tech notes → Good/Better/Best tiers from repair pricebook)
- [x] AI identifies equipment type, visible issues, component condition from photos
- [x] Good tier = minimum fix (band-aid), Better = proper root cause fix, Best = full repair + preventive maintenance
- [x] Build AI-powered repair wizard frontend (customer → photos → notes → AI tiers → review)
- [x] Photo upload step with AI analysis of unit/problem area
- [x] Tech notes field for symptoms, diagnostics, customer complaints
- [x] Review step: see all 3 tiers with itemized pricing, add/remove items, adjust quantities, add notes
- [x] Build repair estimate PDF template with Good/Better/Best options
- [x] Add path selection: AI-Assisted Repair vs Manual Repair on dashboard
- [x] Keep existing manual repair flow as alternative option
- [x] Generate PWA icon sizes (192x192, 512x512, 180x180 Apple touch) from Polar Air logo
- [x] Generate favicon.ico from logo
- [x] Upload icons to CDN and update manifest.json with icon references
- [x] Update index.html with favicon and Apple touch icon links
- [x] Add documents table to schema (estimateId, estimateType, customerName, pdfUrl, createdAt)
- [x] Migrate documents table and add DB helpers
- [x] Update all PDF generation endpoints (install, duct cleaning) to save document records
- [x] Build PDF preview modal component (in-app viewer with download/share buttons)
- [x] Show Documents section on each estimate view page (PDF history with timestamps)
- [x] Build central Documents page accessible from dashboard
- [x] Clear feedback toast when PDF is generated with link to view it
- [x] Build full AI repair wizard frontend (customer → photos → notes → AI tiers → review/edit)
- [x] AI repair wizard Step 1: Customer info with document scanner
- [x] AI repair wizard Step 2: Photo upload for unit/problem photos
- [x] AI repair wizard Step 3: Tech notes free text field
- [x] AI repair wizard Step 4: AI generates Good/Better/Best tiers with itemized line items
- [x] AI repair wizard Step 5: Review/edit — add/remove items, adjust quantities, add notes
- [x] Build repair path selection screen (AI-Assisted vs Manual)
- [x] Route repair path selection to appropriate flow
- [x] Add duct cleaning status tracking (Mark as Sent/Accepted/Declined) to DuctCleaningView (was already implemented)
- [x] Build repair estimate PDF template with Good/Better/Best tiers
- [x] Fix photo upload inputs to accept both camera and library/file uploads (remove capture-only restriction) — all pages: AI repair wizard, install inspection, duct cleaning, document scanner
- [x] Fix PDF preview modal z-index/overlay so no page content bleeds through
- [x] Fix PDF preview modal to use solid background (no transparency)
- [x] Fix PDF display on mobile: use native PDF viewer (Open in new tab) instead of iframe
- [x] Ensure Download button triggers proper file download

## Repair Estimate Fixes (Session 3)

- [x] Create RepairEstimateView page (/repair/:shareId) with proper repair data rendering
- [x] Add /repair/:shareId route to App.tsx
- [x] Increase AI repair photo limit from 6 to 20
- [x] Improve AI repair prompt: smarter Good/Better/Best differentiation, use tech notes + photos to identify actual problem
- [x] Add defensive null checks on all .map() calls in repair flow (AIRepairEstimate.tsx)
- [x] Fix AI repair: Good = band-aid fix only, Better = proper root cause fix, Best = full repair + preventive maintenance
- [x] Pass up to 8 photos (not 4) to AI for analysis
- [x] Update Home dashboard to navigate to /repair/:shareId for repair estimates

## Batch Features (Session 4)

- [x] Dashboard search bar filtering all estimate types by customer name
- [x] Dashboard status filter dropdown (All, Draft, Sent, Accepted, Declined)
- [x] Dashboard estimate type filter (All, Install, Repair, Duct Cleaning, Inspection)
- [x] Search + filters work together with real-time updates
- [x] Show result count (e.g., "Showing 3 of 12")
- [x] Send to Customer button on Install estimate view
- [x] Send to Customer button on Repair estimate view
- [x] Send to Customer button on Duct Cleaning estimate view
- [x] Send options: Email (pre-filled), Text/SMS (pre-filled), Copy Link (clipboard)
- [x] Auto-update status to "Sent" after email/text and record timestamp
- [x] Clone/Duplicate button on Install estimate view
- [x] Clone/Duplicate button on Repair estimate view
- [x] Clone/Duplicate button on Duct Cleaning estimate view
- [x] Clone creates new estimate pre-filled with original data in edit mode
- [x] New cloned estimate gets fresh ID and Draft status

## Features Batch 5

### AI Auto-Suggest Add-ons
- [x] Show "AI Recommended" badge on auto-suggested add-ons in install flow
- [x] Sort AI-recommended add-ons to top of list
- [x] Track which add-ons were AI-suggested vs manually selected

### Customer Acceptance Flow
- [x] Add Accept/Decline buttons on customer-facing Install estimate view
- [x] Add Accept/Decline buttons on customer-facing Repair estimate view
- [x] Add Accept/Decline buttons on customer-facing Duct Cleaning estimate view
- [x] Accept: update status, show confirmation message
- [x] Decline: update status, optional reason dropdown, show message
- [x] Create public endpoints for customer status updates (by shareId)
- [x] Add declineReason column to schema

### Housecall Pro Integration
- [x] Store HCP API key as secret
- [x] Build HCP API helper (server/housecallpro.ts)
- [x] Customer search/lookup from HCP when creating estimates
- [x] Auto-fill customer info from HCP
- [x] Create customer in HCP when saving estimate
- [x] "Send to Housecall Pro" button on all estimate view pages
- [x] Pull customer job history from HCP on estimate view
- [x] Settings/Integration page showing HCP connection status
## HCP Estimate Push Fix
- [x] Fix HCP estimate push payload to include required "options" field
- [x] Test end-to-end with real API call

## Quick Updates (Session 6)
- [x] Include estimate link in HCP notes when pushing estimate to HCP
- [x] Swap PWA icon and favicon to new Polar Air black-on-white logo

## AI Chat Assistant (Session 7)
- [x] Create chat_messages database table for conversation persistence
- [x] Build AI chat agent backend with tool-calling (search pricebook, search estimates, search HCP, calculate pricing, generate custom PDF)
- [x] Build chat UI page with floating access button on dashboard
- [x] Pricebook search tool: query install catalog (159 items) and repair pricebook (267 items)
- [x] Estimate search tool: find estimates by customer name, status, type
- [x] HCP customer search tool: look up customers in Housecall Pro
- [x] Pricing calculator tool: run exact pricing formula for equipment + add-ons
- [x] Custom PDF generation tool: build professional one-off documents with Polar Air branding
- [x] Chat suggested prompts for common questions
- [x] Write vitest tests for chat agent tools

## PWA Icon Fix (Session 7)
- [x] Fix PWA icon logo centering — logo not centered within icon

## AI Chat - Image & Voice Support (Session 8)
- [x] Backend: image upload endpoint that stores to S3 and returns CDN URL
- [x] Backend: update chat agent to accept image URLs and use vision LLM for analysis
- [x] Backend: AI can analyze data plates (model, serial, tonnage, refrigerant, manufacture date)
- [x] Backend: AI can analyze customer info screenshots (name, address, phone, email)
- [x] Backend: AI can analyze equipment photos (unit type, brand, issues, condition)
- [x] Backend: AI can analyze ductwork photos (condition, issues)
- [x] Frontend: photo/attachment button next to chat input
- [x] Frontend: support camera capture and photo library upload
- [x] Frontend: show image thumbnails in chat conversation
- [x] Frontend: allow multiple images per message (up to 5)
- [x] Frontend: microphone button with Web Speech API
- [x] Frontend: visual indicator for active listening (pulsing mic + red bar)
- [x] Frontend: auto-stop after silence detection (browser native)
- [x] Frontend: transcribed text goes to input field for review/edit
- [x] Frontend: auto-send option after pause (configurable, default off for review)
- [x] Write tests for image upload and voice features (6 new tests, 171 total passing)

## Chat Screen Fix & Home Redesign (Session 9)
- [x] Fix AI chat page screen fitting/sizing issues (100dvh, min-h-0, safe-area padding)
- [x] Redesign home: AI Assistant banner at top
- [x] Redesign home: search moved to individual list pages
- [x] Redesign home: 4 category UX boxes (Installs, Repairs, Duct Cleaning, Inspections) with counts + new buttons
- [x] Redesign home: removed estimate list from home screen, moved to /list/:type pages
- [x] Redesign home: analytics — overall conversion rate + total revenue cards
- [x] Redesign home: analytics — revenue by type with progress bars and conversion %
- [x] Redesign home: analytics — weekly trend bar chart (8 weeks)
- [x] Redesign home: analytics — estimated vs won by week, month, YTD
- [x] Backend: analytics tRPC endpoint for dashboard stats
- [x] Write tests for analytics (5 new tests, 176 total passing)
- [x] Created EstimateList page with search, status filter, and delete support

## Blueprint/Plan Analyzer (Session 10)
- [x] Database: blueprint_analyses table (id, userId, filename, status, pages, report JSON, createdAt)
- [x] Database: blueprint_tiles table (id, analysisId, pageNum, tileRow, tileCol, imageUrl, analysisText, status)
- [x] Backend: PDF upload endpoint — upload PDF to S3, create analysis record
- [x] Backend: PDF-to-image conversion — render each page at 200 DPI using sharp/libvips
- [x] Backend: Auto-tiling — slice each page image into 768px grid tiles
- [x] Backend: AI vision analysis — send each tile to vision LLM with HVAC context (4 parallel)
- [x] Backend: Report assembly — combine tile analyses into structured JSON report
- [x] Backend: Progress tracking — real-time status updates (2s polling) as tiles are processed
- [x] Backend: Store tile images in S3, analysis results in DB
- [x] Frontend: Blueprint Analyzer page with PDF upload (drag & drop + file picker)
- [x] Frontend: Multi-page PDF support with tiles grouped by page
- [x] Frontend: Progress indicator with step tracker + tile progress bar
- [x] Frontend: Structured report display (equipment, ductwork, electrical, registers, thermostats, building info, flagged items)
- [x] Frontend: Individual tile viewer with image + analysis text
- [x] Frontend: "Create Estimate from Blueprint" button to pre-fill new estimate
- [x] Dashboard: Add Blueprint Analyzer card (purple gradient) on home screen
- [x] Write vitest tests for tiling logic and report assembly (10 new tests, 186 total passing)

## Blueprint Analyzer - PDF Pipeline Fix (Session 11)
- [x] Switch PDF-to-image from pdfjs/sharp to poppler pdftocairo for robust rendering (falls back to pdftoppm)- [x] Normalize all output to RGB PNG before tiling via sharp .toColorspace('srgb') (handles CMYK, JPEG2000, etc.)- [x] Add per-page error handling so one bad page doesn't kill the whole job (skips failed pages, continues)
- [x] Test with construction-grade PDFs — pdftocairo handles all formats, falls back to pdftoppm if needed
- [x] Added blueprintPipeline.test.ts with 8 integration tests (194 total passing)

## Pricebook Update (Session 12)
- [x] Replace repair_pricebook.json with cleaned-up version (all new prices, restructured categories)
- [x] Add new FLAT RATE BUNDLES section to pricebook (20 bundles across 7 subcategories)
- [x] Verify all places pricebook is consumed — chatAgent.ts, routers.ts, pricing.test.ts all updated
- [x] Updated chatAgent.ts tool descriptions and system prompt counts; updated all tests (195 passing)

## HCP Customer Search Auto-fill (Session 13)
- [x] Audit HCPCustomerLookup component and all customer input forms
- [x] Wire HCP lookup into New Install Estimate form (primary with orange Recommended badge)
- [x] Wire HCP lookup into AI Repair Estimate form (primary with orange Recommended badge)
- [x] Wire HCP lookup into Manual Repair Estimate form (primary with orange Recommended badge)
- [x] Wire HCP lookup into Duct Cleaning Estimate form (primary with orange Recommended badge)
- [x] Wire HCP lookup into New Inspection form (primary with orange Recommended badge)
- [x] Blueprint Analyzer: no customer input fields — not applicable
- [x] HCP search shown as primary input, photo scan + manual entry as fallbacks — 195 tests passing

## Edit Mode for All Estimates & Reports (Session 14)
- [ ] Backend: update endpoint for install estimates (customer info, equipment, add-ons, notes)
- [ ] Backend: update endpoint for repair estimates (customer info, line items, tiers, quantities)
- [ ] Backend: update endpoint for duct cleaning estimates (customer info, property details, tier)
- [ ] Backend: update endpoint for inspection reports (all fields)
- [ ] Backend: update endpoint for blueprint analysis reports (extracted findings)
- [ ] Frontend: edit mode on EstimateView (install) — edit customer, equipment, add-ons, notes; live price recalc
- [ ] Frontend: edit mode on RepairEstimateView — edit customer, line items, quantities, tier selection
- [ ] Frontend: edit mode on DuctCleaningView — edit customer, property details, conditions, tier
- [ ] Frontend: edit mode on InspectionView — edit all fields
- [ ] Frontend: edit mode on BlueprintAnalyzer detail view — edit extracted findings
- [ ] Edit/Save/Cancel button pattern consistent across all pages
- [ ] Price recalculates live when line items or selections change in edit mode

## Repair Pricebook Item Search (Session 15)
- [ ] Add searchable pricebook item list to repair estimate "Add Item" flow
- [ ] Search across all 171 items + 20 flat rate bundles by name/category
- [ ] Auto-fill name, price, and category when item selected
- [ ] Keep custom item entry as fallback option
- [ ] Wire into both AI Repair and Manual Repair estimate forms

## Enriched AI Reports (Session 15)
- [x] AI Inspection: Equipment Information table (Brand, Model, Type, Refrigerant, Age, Location)
- [x] AI Inspection: System Operation & Measured Performance table (pressures, temps, amp draws)
- [x] AI Inspection: Performance Analysis paragraph comparing to normal ranges
- [x] AI Inspection: Physical Condition Observations detailed bullet list
- [x] AI Inspection: Primary Issues Identified numbered list with sub-bullets
- [x] AI Inspection: Recommendations with priority tiers (Immediate, Secondary, Replacement)
- [x] AI Inspection: Summary/Overall Assessment professional paragraph
- [x] AI Inspection: Disclaimer about operational status at time of inspection
- [x] AI Repair: Similar enrichment for repair estimate detail level
- [x] PDF templates: Update to match professional format with tables, section headers, branding

## Cross-Linking Workflows (Session 15)
- [x] RepairEstimateView: "Repair Not Worth It?" CTA card with "Create Replacement Estimate" button
- [x] Replacement estimate pre-fills customer name, address, phone, email from repair estimate
- [x] Replacement estimate carries over diagnosis context (first 500 chars) as existing system notes
- [x] NewEstimate handles from_repair URL param (same as from_inspection, with distinct toast)
- [x] InspectionView: "Issues Found? Build a Repair Estimate" CTA card (amber/orange gradient)
- [x] InspectionView: "System Near End of Life? Build a Replacement Estimate" CTA card (blue gradient)
- [x] Both CTAs replace the old single-button CTA; duplicate bottom CTA removed
- [x] Repair estimate pre-fills customer info + tech notes with inspection findings (primary issues + observations)
- [x] AIRepairEstimate handles from_inspection URL param: pre-fills customer + tech notes with context

## V2.0 Conversational AI Rebuild
- [x] New side menu layout (New Job, Documents, Customers, Pricebook, Settings)
- [x] Conversational chat UI as the main job builder
- [x] Chat: "What kind of job?" flow (Repair, Inspection, Duct Cleaning, Replacement)
- [x] Chat: Customer lookup (HCP search, photo scan, manual entry)
- [x] Chat: Photo upload in chat (camera/gallery)
- [x] Chat: AI processes photos, asks smart follow-ups
- [x] Chat: AI proposes estimate with pricebook items, explains reasoning
- [x] Chat: Tech confirms/adjusts conversationally
- [x] Chat: Good/Better/Best tiers generated conversationally
- [x] Chat: Cross-sell (repair → replacement suggestion)
- [x] Chat: AI generates estimate, PDF, ready to push to HCP
- [x] Chat: Voice input support
- [x] Documents page (all generated PDFs, searchable)
- [x] Customers page (HCP-synced customer list)
- [x] Pricebook page (searchable, viewable)
- [x] Settings page (HCP connection, etc.)
- [x] Remove Blueprint Analyzer from navigation
- [ ] Remove old form-based wizard pages (kept as legacy routes for now)
- [x] AI chat backend: conversational tRPC procedure with tool-calling
- [x] PWA icon stays (dark blue background, white Polar Air logo)

## PDF Template Redesign (Session 17)
- [x] Upload white logo to CDN for PDF header
- [x] Create shared PDF style module (CSS, header, footer, section helpers)
- [x] Rebuild install estimate PDF to match reference (navy header, blue sections, pricing table, exclusions box, signature block, footer)
- [x] Rebuild repair estimate PDF to match reference style
- [x] Rebuild duct cleaning estimate PDF to match reference style
- [x] Rebuild inspection report PDF to match reference style
- [x] All PDFs: dark navy header band with white logo
- [x] All PDFs: blue section headers with clean hierarchy
- [x] All PDFs: professional pricing tables (dark blue header row, alternating rows, highlighted total)
- [x] All PDFs: exclusions in amber/highlighted box
- [x] All PDFs: signature/acceptance block at bottom
- [x] All PDFs: footer with ROC# 359982, (480) 788-1624, disclaimer
- [x] All PDFs: spacious, premium layout
- [x] Update PDF template tests

## Chat UI Polish (Session 18)
- [x] Clean layout that fits screen properly (no awkward spacing/overflow)
- [x] Professional chat bubbles and message styling
- [x] Input area polished for mobile and desktop
- [x] Cohesive spacing, typography, and colors
- [x] Mobile-optimized for field tech use on phones
- [x] Overall premium feel without changing functionality

## iPhone Safe Area Fix (Session 19)
- [x] Fix chat input bar bottom padding for iPhone home indicator / rounded corners

## Document Generation System (Session 20)
- [x] Database schema for document drafts (all 4 types)
- [x] Shared PDF template engine with Polar Air branding
- [x] Replacement Estimate: smart form with pricebook integration
- [x] Replacement Estimate: PDF template (Good/Better/Best, discounts, tax credits)
- [x] Duct Cleaning Estimate: smart form with tiered options
- [x] Duct Cleaning Estimate: PDF template (Basic/Standard/Premium cards)
- [x] Hail Damage Inspection: smart form with equipment and findings
- [x] Hail Damage Inspection: PDF template (findings, measurements, recommendations)
- [x] New Construction Bid: smart form with scope sections
- [x] New Construction Bid: PDF template (rough-in, trim-out, startup)
- [x] Document type selector page
- [x] tRPC procedures for CRUD, PDF generation, draft management
- [x] Navigation integration (Documents section in sidebar)
- [x] Draft save/load functionality
- [x] PDF export/download

## Document PDF Template Redesign v2 (Session 21)
- [x] Study all 3 reference PDFs (duct cleaning, hail inspection, new construction)
- [x] Rebuild Replacement Estimate PDF to match reference style exactly
- [x] Rebuild Duct Cleaning Estimate PDF to match reference style exactly
- [x] Rebuild Hail Damage Inspection PDF to match reference style exactly
- [x] Rebuild New Construction Bid PDF to match reference style exactly
- [x] Full-width header with large logo, company info left, doc type right
- [x] Blue accent rule divider below header
- [x] Gray card boxes for customer info with blue small-caps labels
- [x] Navy section banner headers for major sections
- [x] Side-by-side option cards with colored borders/badges (gold RECOMMENDED, gray NOT RECOMMENDED)
- [x] Color-coded status indicators (red ELEVATED, amber LOW, green OK)
- [x] Amber/gold bordered disclaimer/exclusions boxes
- [x] Professional dual signature block
- [x] Branded footer on every page
- [x] Update tests for new template output

## Bulk File Upload & Conversation Sidebar (Session 22)
- [x] Bulk file upload: multiple attribute on file input
- [x] Bulk file upload: drag and drop multiple files
- [x] Bulk file upload: show thumbnails for images, file icons for non-images
- [x] Bulk file upload: support jpg, png, heic, pdf, xlsx
- [x] Conversation sidebar: IndexedDB persistence layer
- [x] Conversation sidebar: "New Chat" button
- [x] Conversation sidebar: list all conversations with titles
- [x] Conversation sidebar: auto-generate title from first message
- [x] Conversation sidebar: click to load and continue conversation
- [x] Conversation sidebar: current conversation highlighted
- [x] Conversation sidebar: rename conversations
- [x] Conversation sidebar: delete conversations
- [x] Conversation sidebar: mobile collapsible drawer
- [x] Conversation sidebar: fresh chat on app open, previous chats accessible

## Duct Cleaning Pricing Engine (Session 23)
- [x] Import duct cleaning pricebook JSON into shared data
- [x] Build pricing calculation engine (onsite + remote modes)
- [x] Onsite Inspection Mode: supply vents, returns, condition, package, add-ons, surcharges
- [x] Remote Estimate Mode: sqft, systems, duct type → price range
- [x] Duct cleaning estimator page with mode toggle
- [x] Wire into sidebar navigation and document creation flow
- [x] Tests for pricing calculations (23 tests)

## Chat History Discoverability (Session 24)
- [x] Replace tiny clock icon with clearly labeled "Chat History" button in chat header
- [x] Add persistent sidebar toggle on desktop (always-visible left panel or labeled button)
- [x] Make chat history prominent on mobile (labeled tab/button, easy to tap)
- [x] Show conversation count badge on the history button

## Larry Mascot Integration (Session 25)
- [x] Upload all 5 Larry images to CDN
- [x] Create shared/larry.ts constants file
- [x] Replace GlacierIcon chat avatar with Larry avatar in NewJob.tsx
- [x] Replace empty state hero with Larry full-body in NewJob.tsx
- [x] Add Larry thinking image for loading/thinking states in NewJob.tsx
- [x] Replace icons in AIChat.tsx with Larry images
- [x] Replace icons in Home.tsx with Larry images
- [x] Replace icons in AppLayout.tsx sidebar with Larry avatar
- [x] Replace icons in AIRepairEstimate.tsx with Larry images
- [x] Replace icons in NewInspection.tsx with Larry images
- [x] Replace icons in InspectionView.tsx with Larry images
- [x] Replace icons in DuctCleaningEstimate.tsx with Larry images
- [x] Replace icons in DuctCleaningView.tsx with Larry images
- [x] Replace icons in RepairPathSelection.tsx with Larry images
- [x] Rename "AI Assistant" / "AI Job Assistant" to "Larry" throughout
- [x] Update loading text to "Larry is thinking..." style
- [x] Update placeholder text to "Ask Larry..." style
- [x] Remove GlacierIcon component (no longer needed — kept as unused file)

## Session 26 Updates
- [x] Upload larry_estimate_v2.png to CDN and update shared/larry.ts
- [x] Replace old estimate Larry image with v2 in AIRepairEstimate.tsx and NewJob.tsx
- [x] Wire larry_thumbsup into success/confirmation screens (estimate generated, PDF ready)
- [x] Create PWA favicon (cropped Larry head) and home screen icons (192px, 512px)
- [x] Update manifest.json and index.html with new favicon/icons
- [x] Wire conversational duct cleaning estimates into AI chat (Larry walks user through estimate)
- [x] Add duct cleaning pricing data as LLM tool/context in chat backend

## Duct Cleaning Estimate Bugs (Session 27)
- [x] Fix step 3/4 navigation — Next button missing/disabled/not working
- [x] Fix input data getting mangled between steps (sqft, vent count, etc.)
- [x] Fix Good/Better/Best tiers all showing the same price
- [x] Test entire flow end-to-end (both Onsite and Remote modes)

## Duct Cleaning Review Page Overflow Bugs (Session 28)
- [x] Fix Remote review page content cut off — save button not visible
- [x] Fix Onsite review page content cut off — tiers and save button not visible
- [x] Add sticky Save/Generate PDF button on both review pages
- [x] Ensure all three pricing tiers are fully visible and scrollable on onsite review

## Inspection Report PDF Bugs (Session 29)
- [x] Fix generate_custom_pdf to use branded Polar Air PDF template (pdfStyles.ts shared functions)
- [x] Add multi-option support (Good/Better/Best as separate option cards, not one summed table)
- [x] Update system prompt to instruct LLM to use options array for multi-tier PDFs
- [x] Each tier has its own line items, subtotal, discount, and total
- [x] Match the chat view presentation of pricing tiers

## Chat Bulk File Upload Bug (Session 30)
- [x] Fix handleFileSelect stale closure — use functional updater to avoid stale pendingFiles.length
- [x] Read all files in parallel with Promise.all instead of sequential await
- [x] Ensure file inputs have multiple attribute for iOS Safari multi-select (already present)
- [x] Add per-file error handling so one bad file doesn't block the rest

## iOS HEIC Photo Upload Fix (Session 31)
- [x] Add compressImageToJpeg() helper using Canvas API (HEIC→JPEG conversion + resize to 1920px max)
- [x] Apply compression during read phase so thumbnails also show JPEG previews
- [x] Switch upload loop from Promise.all to sequential for-loop to prevent httpBatchLink batching all photos into one giant POST request
- [x] Always send mimeType: "image/jpeg" for compressed images (avoids HEIC MIME type rejection)
- [x] Add per-file error handling: failed files are skipped with a named toast, not aborting all uploads
- [x] Add uploadProgress state for "Uploading X of Y..." display during sequential uploads
- [x] Add 8 new vitest tests covering all fix components
