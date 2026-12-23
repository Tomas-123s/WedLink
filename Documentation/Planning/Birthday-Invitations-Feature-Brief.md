# WedLink – Birthday Invitations Feature & First Animated Template

You are working on my existing project, WedLink.

Your task is to extend the existing Wedding Invitation platform by adding a complete Birthday Invitations section and implementing its first children's birthday invitation template.

## 1. Important: Understand the Existing Project First

Before making any changes:

1. Inspect the entire existing project structure.
2. Understand the current React frontend architecture.
3. Understand the ASP.NET Core Web API backend architecture.
4. Inspect the existing database structure and EF Core configuration.
5. Understand how Wedding Invitations currently work:
   - Invitation creation and management.
   - Public invitation pages.
   - Countdown functionality.
   - Guest messages.
   - Admin management.
6. Identify reusable components, services, APIs, and database entities.

Do not rewrite existing functionality.

Do not replace the current architecture or introduce unnecessary technologies.

Preserve the existing coding style and conventions.

If something is unclear, explain it before making assumptions.

## 2. Birthday Invitations – Business Requirements

Add a new invitation category called Birthday Invitations.

Important requirements:

- The service must support both children's and adults' birthday invitations.
- Do not restrict the entire Birthday section to children.
- The first template we will implement is designed for children's birthdays.
- Birthday invitations must support:
  - Birthday countdown.
  - Guest congratulatory messages.
  - Birthday information.
  - Photo gallery.
  - Animated visual experience.
- Birthday invitations must NOT have:
  - RSVP functionality.
  - Attendance confirmation.
  - Companion count.

Wedding and Birthday invitations should remain separate in their business rules.

Reuse existing shared systems where appropriate, especially countdown and guest messages, without breaking Wedding functionality.

Remember that WedLink is a custom invitation service. It is not a self-service invitation builder for customers.

## 3. Frontend – Birthday Section

Add a Birthday Invitations section to the existing website.

Requirements:

- Follow the existing WedLink design system.
- Make Wedding and Birthday invitations clearly distinguishable.
- Display available Birthday designs.
- Prepare the structure to support more Birthday templates in the future.
- The first available Birthday design should be the children's animated corporate-themed design described below.
- Keep the interface responsive, especially on mobile devices.

Do not redesign unrelated website pages.

## 4. First Birthday Template – Visual Direction

We have already approved three visual assets:

- City background: public/assets/birthday/city.png
- Corporate building entrance: public/assets/birthday/building.png
- Executive office interior: public/assets/birthday/office.png

Use these exact assets if they exist.

Do not replace them with alternative images.

If the files are missing, stop and tell me which files need to be added. Do not generate fake replacements.

Maintain visual consistency with the approved images:
- Color palette.
- Lighting.
- 3D cartoon appearance.
- Materials and textures.
- Overall atmosphere.

The design should feel like an animated cartoon experience, not a conventional static website.

## 5. Opening Experience – Main Priority

Implement the opening experience using the three approved images.

Scene 1 – City:
- Display the city as the initial full-screen scene.
- Add subtle movement to create depth.
- Introduce the invitation experience.

Scene 2 – Corporate Building:
- Transition from the city to the building entrance.
- Use a cinematic camera zoom.
- Make the transition smooth and visually connected.

Scene 3 – Executive Office:
- Transition into the office.
- Create the feeling that the visitor has entered the company.
- Prepare a clear visual area where the child's real photo, name, and age can be displayed.

The child’s real photographs must be provided by the invitation owner. Do not generate an AI child portrait.

Use scroll-based storytelling or another suitable interaction if it improves the experience.

The visitor should feel like they are moving through a short animated story.

## 6. Animation and Technical Requirements

First inspect the existing frontend dependencies.

Choose animation libraries only when they provide real value.

GSAP may be used for:
- Scroll-based animation.
- Camera-like zoom effects.
- Scene transitions.
- Parallax effects.
- Timeline-based animations.

Motion may be used for smaller interface animations if needed.

Do not install multiple animation libraries without a clear reason.

Important:
- Optimize for mobile devices.
- Avoid unnecessarily large assets.
- Avoid excessive animations.
- Respect reduced-motion accessibility preferences.
- Prevent horizontal overflow.
- Keep scrolling smooth.
- Avoid performance-heavy effects.

The three approved images are complete scene backgrounds for now. Do not assume that every visual element must be a separate 3D model.

## 7. Birthday Invitation Content

Prepare the first template to display:

1. Opening animation.
2. Child's real photo.
3. Child's name.
4. Birthday age.
5. Birthday date.
6. Birthday time.
7. Birthday location.
8. Countdown.
9. Photo gallery.
10. Guest congratulatory messages.
11. Closing celebration scene.

Guest messages should allow visitors to enter their name and write a congratulatory message.

The invitation owner/admin should be able to manage messages according to the existing WedLink management approach.

Do not add RSVP or companion-count functionality.

## 8. Backend and Database

Inspect the existing backend and database before implementing anything.

Determine which existing entities and services can be reused.

Add only the necessary Birthday-specific functionality.

Requirements:
- Keep the existing three-tier architecture.
- Preserve the existing EF Core approach.
- Keep business logic in the appropriate layer.
- Do not put database logic inside controllers.
- Do not duplicate existing countdown or message systems unnecessarily.
- Keep Wedding and Birthday business rules independent.
- Ensure that Birthday invitations are correctly identified and handled by the backend.

Do not introduce unnecessary tables or complex abstractions.

If database changes are required:
- Explain the changes.
- Create the appropriate EF Core migration.
- Preserve existing data.
- Do not reset or recreate the database.

## 9. Admin Management

Inspect the existing admin panel and extend it consistently.

Prepare the ability to:
- Create/manage Birthday invitations.
- Select the Birthday template.
- Manage invitation details.
- Upload and manage the child's photos.
- View and manage congratulatory messages.

Do not introduce a customer login or self-service editing system.

## 10. Implementation Rules

Work in small, understandable stages.

### Phase 1 – Analysis
Inspect the repository and explain:
- Current architecture.
- Existing reusable components.
- Required frontend changes.
- Required backend changes.
- Required database changes.
- Any missing assets.

Do not modify files during this phase.

### Phase 2 – Birthday Foundation
Implement the Birthday category and its basic structure while preserving Wedding functionality.

### Phase 3 – Opening Experience
Implement the animated three-scene opening using the approved images.

### Phase 4 – Birthday Content
Implement the birthday details, countdown, gallery, and guest messages.

### Phase 5 – Backend and Admin
Complete the necessary backend integration and admin management.

### Phase 6 – Testing
Test:
- Existing Wedding invitations.
- Birthday invitations.
- Countdown.
- Guest messages.
- Mobile responsiveness.
- Animation performance.
- Database persistence.

After each phase:
1. Explain what you implemented.
2. List the files you created or modified.
3. Explain any important technical decisions.
4. Report any problems.
5. Wait for my approval before moving to the next phase.

## Final Instructions

- Do not rewrite the entire project.
- Do not break existing Wedding functionality.
- Do not invent requirements.
- Do not add unnecessary complexity.
- Do not use mock or in-memory databases instead of the real existing SQL Server database.
- Keep the code readable and understandable for a student learning software engineering.
- Prioritize a working, maintainable implementation over unnecessary visual effects.

Start with Phase 1 only. Analyze the existing repository and report your findings before changing any code.