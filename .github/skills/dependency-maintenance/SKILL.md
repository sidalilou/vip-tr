---
name: dependency-maintenance
description: Dependency and SDK compatibility maintenance guidance
---
# Dependency maintenance
- Keep Node, Next, Expo, React Native and Prisma mutually compatible.
- Commit lockfiles and run npm audit; investigate relevant advisories.
- Audit output does not prove that updates eliminate every vulnerability.
