# Epics and Sprints - Use Case Analysis

## Use Case Understanding

### **Epics** - Large Feature Grouping
**Purpose**: Group related tasks together to represent large features or work items

**Key Characteristics**:
- Belongs to a **Project** (required)
- Has **optional** start_date and end_date (must be within project dates if provided)
- Has **status**: To Do, In Progress, Completed, Cancelled
- Has a **color** (hex code) for visual identification
- **Tasks can be assigned** to an epic (many-to-one relationship)
- **Progress** is automatically calculated: `(completed_tasks / total_tasks) * 100`
- A task can belong to **both an epic AND a sprint** simultaneously

**Use Cases**:
- Organize tasks by feature (e.g., "User Authentication Epic")
- Track progress of large work items
- Visual grouping with colors
- Long-term planning (optional dates)

---

### **Sprints** - Time-Boxed Iterations
**Purpose**: Agile/Scrum sprint management for time-boxed development cycles

**Key Characteristics**:
- Belongs to a **Project** (required)
- Has **required** start_date and end_date (must be within project dates)
- Has **status**: planned, active, completed
- Has a **goal** (optional text description)
- **Only ONE active sprint per project** at a time
- **Tasks can be assigned** to a sprint (many-to-one relationship)
- Tracks **story points** (velocity calculation)
- When **completed**, incomplete tasks are automatically moved back to backlog (sprint set to null)

**Use Cases**:
- 2-week development cycles
- Sprint planning and tracking
- Velocity measurement (story points completed)
- Burndown charts
- Sprint retrospectives

---

## Relationship Model

```
Project
  ├── Epics (many)
  │     └── Tasks (many, optional epic assignment)
  │
  └── Sprints (many)
        └── Tasks (many, optional sprint assignment)

Task
  ├── epic (optional) - can belong to an epic
  ├── sprint (optional) - can belong to a sprint
  └── story_points (optional) - used for sprint velocity
```

**Important**: A task can belong to:
- An epic only
- A sprint only
- Both an epic AND a sprint
- Neither (backlog)

---

## Backend Endpoints

### Epic Endpoints
- `GET /epics/` - List epics (filterable by project, status)
- `GET /epics/{id}/` - Get epic details
- `POST /epics/` - Create epic
- `PUT /epics/{id}/` - Update epic
- `DELETE /epics/{id}/` - Delete epic
- `GET /epics/{id}/tasks/` - Get all tasks in epic
- `POST /epics/{id}/add_task/` - Add task to epic
- `POST /epics/{id}/remove_task/` - Remove task from epic
- `POST /epics/{id}/change_status/` - Change epic status
- `GET /epics/{id}/stats/` - Get epic statistics

### Sprint Endpoints
- `GET /sprints/` - List sprints (filterable by project, status)
- `GET /sprints/{id}/` - Get sprint details
- `POST /sprints/` - Create sprint
- `PUT /sprints/{id}/` - Update sprint
- `DELETE /sprints/{id}/` - Delete sprint
- `GET /sprints/{id}/tasks/` - Get all tasks in sprint
- `POST /sprints/{id}/add_task/` - Add task to sprint
- `POST /sprints/{id}/remove_task/` - Remove task from sprint
- `POST /sprints/{id}/start_sprint/` - Start sprint (change to active)
- `POST /sprints/{id}/complete_sprint/` - Complete sprint (change to completed)
- `GET /sprints/{id}/stats/` - Get sprint statistics
- `GET /sprints/{id}/burndown/` - Get burndown chart data

---

## Issues Found

### 1. **API Endpoint Mismatch**
- Frontend uses: `sprintService.start(id)` → calls `/sprints/{id}/start/`
- Backend expects: `/sprints/{id}/start_sprint/`
- Frontend uses: `sprintService.complete(id)` → calls `/sprints/{id}/complete/`
- Backend expects: `/sprints/{id}/complete_sprint/`

### 2. **Missing Task Management UI**
- No way to add/remove tasks from epics
- No way to add/remove tasks from sprints
- No task list view in epic/sprint details

### 3. **Missing Statistics Display**
- Epic stats endpoint exists but not displayed
- Sprint stats endpoint exists but not displayed
- Burndown chart data available but not visualized

### 4. **Date Format Handling**
- Need to handle date strings from backend (may include time)
- Should format dates properly for display

### 5. **Sprint Status Management**
- Status should be managed through `start_sprint` and `complete_sprint` actions
- Direct status editing should be restricted (only for planned status)
- Need to handle "only one active sprint" restriction

### 6. **Error Handling**
- Need better error messages for:
  - Sprint start: "Cannot start before start date"
  - Sprint start: "Another sprint is already active"
  - Sprint complete: "Can only complete active sprints"
  - Task assignment: "Task must belong to same project"

### 7. **Project Filtering**
- Epics and sprints should be filterable by project
- Should show project name in cards

---

## Recommendations

1. Fix API endpoint names in `sprintService`
2. Add task management modals for epics and sprints
3. Add statistics display in epic/sprint detail views
4. Add project filtering in list views
5. Improve error handling with specific error codes
6. Add burndown chart visualization for sprints
7. Add validation for date ranges within project dates




