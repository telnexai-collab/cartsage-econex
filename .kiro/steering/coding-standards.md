# CartSage Coding Standards

> Kiro steering file for consistent code quality
> These conventions are automatically applied by Kiro during development

## TypeScript/React Conventions

### Component Structure
```typescript
// Always use functional components with TypeScript
export default function ComponentName() {
  // 1. Hooks first (useState, useEffect, custom hooks)
  // 2. Derived state / computations
  // 3. Event handlers
  // 4. Return JSX
}
```

### Naming Conventions
- **Components**: PascalCase (`QuickScan.tsx`, `TokenBalance.tsx`)
- **Hooks**: camelCase with `use` prefix (`useWallet`, `useCarbon`)
- **Files**: Match component name (`SolanaWallet.tsx` exports `SolanaWallet`)
- **Constants**: SCREAMING_SNAKE_CASE (`API_URL`, `BOT_MATCH_TIMEOUT_SECONDS`)

### State Management
- Use React Context for global state (`AppContext`)
- Use `useState` for local component state
- Use `localStorage` for persistence (with SSR guards)

## Python/FastAPI Conventions

### API Router Structure
```python
# routers/{feature}.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/feature", tags=["feature"])

class RequestModel(BaseModel):
    field: str

@router.post("/endpoint")
async def endpoint_name(request: RequestModel):
    pass
```

### Error Handling
- Use `HTTPException` for API errors
- Log errors with `logger.error()`
- Return meaningful error messages

### Database Operations
- Use Supabase client via `get_supabase()`
- Always include error handling for DB operations
- Use in-memory cache as fallback when appropriate

## Styling Guidelines

### Chakra UI Usage
- Prefer Chakra components over native HTML
- Use theme colors (`green.500`, `gray.600`)
- Apply responsive styles with array syntax `{{ base: '1', md: '2' }}`

### Animation
- Use Framer Motion for complex animations
- Keep animations subtle (200-300ms duration)
- Respect `prefers-reduced-motion`

## Git Commit Messages
```
feat: Add staked battle mode with SAGE wagering
fix: Correct Supabase localStorage key for balance fetch
docs: Update Kiro specifications
refactor: Move token logic to centralized router
```
