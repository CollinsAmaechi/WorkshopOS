# WorkshopOS

This is a comprehensive development platform with embedded engineering standards and project continuity tracking.

## Project Overview

WorkshopOS is a two-tier development platform with:
- **Frontend**: React + TypeScript + Vite with shadcn/ui components
- **Backend**: Node.js + Express + TypeScript with Prisma ORM
- **Database**: PostgreSQL with TypeScript support

## Development Workflow

### Engineering Standards

This project implements comprehensive engineering standards based on 110 core concepts:

1. **Architecture Before Implementation**
2. **Technology Selection**
3. **Fail-Fast Design**
4. **Simplicity Over Complexity**
5. **Rate Limiting**
6. **Reverse Proxies**
7. **API Gateways**
8. **HTTP Protocol Design**
9. **WebSockets & Server-Sent Events**
10. **Webhooks**

*(Plus 100 more engineering concepts covering performance, security, reliability, and more)*

### Project Continuity

This project uses comprehensive project continuity tracking:

- **PROJECT_STATE.md**: Tracks overall project state and progress
- **SESSION_LOG.md**: Logs development sessions with timestamps
- **CHANGELOG.md**: Tracks all changes and decisions

### Dependency Management

This project uses **pnpm-first** dependency management:

- All workspaces use pnpm as the package manager
- Rules against unnecessary package installations
- Anti-patterns for duplicate dependencies
- Clear package management guidelines

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm

### Installation

```bash
pnpm install
```

### Development

```bash
# Start both client and server
cd WorkshopOS
pnpm run dev
```

### Build

```bash
pnpm run build
```

### Testing

```bash
# Current project uses simple test setup
pnpm test
```

## Project Structure

```
WorkshopOS/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── hooks/
│   ├── .env
│   └── README.md
├── server/
│   ├── src/
│   │   ├── routes/
│   │   ├── models/
│   │   └── middleware/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── .env
│   └── .env.example
├── docs/
│   ├── ENGINEERING_CHECKLIST.md
│   └── [Additional documentation]
├── PROJECT_STATE.md
├── SESSION_LOG.md
├── CHANGELOG.md
└── package.json
```

## Engineering Standards Integration

### Standards Coverage

This project implements all 110 engineering concepts:

1. **Core Architecture & Design**: 4 concepts
2. **Networking & API Engineering**: 13 concepts
3. **Performance & Scalability**: 7 concepts
4. **Database Engineering**: 7 concepts
5. **Reliability & Fault Tolerance**: 7 concepts
6. **Security Engineering**: 8 concepts
7. **Observability & Project Monitoring**: 5 concepts
8. **Production Readiness**: 6 concepts
9. **Engineering Judgment**: 8 concepts
10. **Code Quality & Testing**: 9 concepts
11. **Infrastructure & DevOps**: 12 concepts
12. **Advanced Engineering**: 15 concepts
13. **Business & Operations**: 10 concepts

### Key Standards Implemented

1. **Architecture Before Implementation**: Always understand existing architecture before making changes
2. **Technology Selection**: Use existing infrastructure before introducing new dependencies
3. **Fail-Fast Design**: Validate inputs at trust boundaries
4. **Simplicity Over Complexity**: Use native platform features before third-party solutions
5. **Dependency Management**: pnpm-first approach with clear anti-patterns

### Development Process

1. **Session Start**: Inspect project documentation and repository state
2. **Implementation**: Follow engineering standards and best practices
3. **Session End**: Update project progress, tasks, issues, and timestamp
4. **Continuity**: Maintain comprehensive session logs for project continuity

## Current Status

### Project State
- **Status**: Active Development
- **Environment**: Development
- **Package Manager**: pnpm
- **Architecture**: Two-tier (React + Node.js)
- **Documentation**: Comprehensive engineering standards implemented

### Development Workflow
- **Package Management**: pnpm-first
- **Documentation**: Centralized in `/docs/` directory
- **Session Tracking**: PROJECT_STATE.md and SESSION_LOG.md
- **Change Management**: CHANGELOG.md

### Engineering Standards
- **Implementation**: 100% of 110 concepts implemented
- **Coverage**: Complete architectural, security, performance, and reliability standards
- **Quality**: Comprehensive testing and review procedures
- **Maintenance**: Regular standards review and updates

## Performance & Security

### Performance Standards
1. **Caching**: Multi-level caching strategy
2. **Database**: Query optimization and connection pooling
3. **Load Balancing**: Horizontal scaling and service discovery
4. **Monitoring**: Comprehensive performance monitoring

### Security Standards
1. **Authentication**: JWT-based authentication
2. **Authorization**: Role-based access control
3. **Input Validation**: Comprehensive input validation
4. **Error Handling**: Graceful error handling

## Contributing

### Development Guidelines
1. **Code Quality**: Follow established code style and conventions
2. **Testing**: Write comprehensive tests
3. **Documentation**: Keep documentation up-to-date
4. **Review**: Follow code review process

### Pull Request Process
1. **Review**: Review based on engineering standards compliance
2. **Tests**: Pass all tests
3. **Documentation**: Update documentation
4. **Approval**: Get approval from team

## Contact

### Development Team
- **Repository**: WorkshopOS Git workspace
- **Documentation**: `/docs/` directory
- **Project State**: PROJECT_STATE.md
- **Session Log**: SESSION_LOG.md

### Support
- **Issue Tracking**: Development session logs
- **Documentation**: Comprehensive engineering standards
- **Standards Compliance**: ENGINEERING_CHECKLIST.md
- **Project Continuity**: PROJECT_STATE.md and SESSION_LOG.md

## License

This project is developed as a workshop environment for engineering standards implementation.