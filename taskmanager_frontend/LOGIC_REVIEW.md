# Comprehensive Logic Review - Projects, Tasks, Sprints

## Overview
This document reviews all logic for Projects, Tasks, Sprints, and related operations to ensure frontend-backend alignment.

---

## 1. PROJECT LOGIC

### 1.1 Create Project
**Backend (`ProjectViewSet.perform_create`)**:
- ✅ Creator is automatically added as member
- ✅ Members are set from `members` array
- ✅ Notifications sent to all members except creator
- ✅ Requires `IsAdminOrHigher` permission

**Frontend (`ProjectForm.jsx`)**:
- ✅ Handles `members` as array of user IDs
- ✅ Validates required fields (name, start_date, end_date)
- ✅ Validates end_date > start_date
- ✅ Uses `projectService.create()` correctly

**Issues Found**: None

---

### 1.2 Update Project
**Backend (`ProjectViewSet.update`)**:
- ✅ Standard DRF update
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Validates dates in serializer

**Frontend (`ProjectForm.jsx`)**:
- ✅ Pre-fills form with existing project data
- ✅ Handles date formatting correctly
- ✅ Uses `projectService.update()` correctly

**Issues Found**: None

---

### 1.3 Delete Project
**Backend (`ProjectViewSet.perform_destroy`)**:
- ✅ Logs deletion for audit
- ✅ CASCADE deletes handled by Django (tasks, epics, sprints)
- ✅ Requires `IsAdminOrHigher` permission

**Frontend (`ProjectsPage.jsx`)**:
- ✅ Uses confirmation dialog
- ✅ Uses `projectService.delete()` correctly
- ✅ Invalidates queries after deletion

**Issues Found**: None

---

### 1.4 Add Member
**Backend (`ProjectViewSet.add_member`)**:
- ✅ Validates `user_id` is provided
- ✅ Validates user is active (`is_active = True`)
- ✅ Validates user is verified (`is_verified = True`)
- ✅ Prevents duplicate members
- ✅ Sends notification to added member
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Error codes: `missing_user_id`, `user_inactive`, `user_unverified`, `already_member`, `user_not_found`

**Frontend (`MemberManagement.jsx`)**:
- ✅ Uses `supportingService.getAvailableUsersForProject()` for adding
- ✅ Filters out existing members
- ✅ Uses `projectService.addMember()` correctly
- ✅ Handles errors with toast notifications

**Issues Found**: ✅ **VERIFIED** - Logic matches

---

### 1.5 Remove Member
**Backend (`ProjectViewSet.remove_member`)**:
- ✅ Validates `user_id` is provided
- ✅ Validates user is a member
- ✅ **Prevents removing project creator** (unless SuperAdmin)
- ✅ **Prevents self-removal** (unless SuperAdmin)
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Error codes: `missing_user_id`, `not_member`, `cannot_remove_creator`, `self_removal`, `user_not_found`

**Frontend (`MemberManagement.jsx`)**:
- ✅ Uses `projectService.getMembers()` for removing
- ✅ Uses `projectService.removeMember()` correctly
- ✅ Handles errors with toast notifications

**Issues Found**: ✅ **VERIFIED** - Logic matches

---

### 1.6 Archive Project
**Backend (`ProjectViewSet.archive`)**:
- ✅ Sets `is_active = False`
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Logs archive action

**Frontend (`ProjectsPage.jsx`)**:
- ✅ Uses `projectService.archive()` correctly
- ✅ Shows "Archive" button only for active projects
- ✅ Invalidates queries after archiving

**Issues Found**: None

---

### 1.7 Activate Project
**Backend (`ProjectViewSet.activate`)**:
- ✅ Sets `is_active = True`
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Logs activation action

**Frontend (`ProjectsPage.jsx`)**:
- ✅ Uses `projectService.activate()` correctly
- ✅ Shows "Activate" button only for inactive projects
- ✅ Invalidates queries after activation

**Issues Found**: None

---

## 2. TASK LOGIC

### 2.1 Create Task
**Backend (`TaskViewSet.perform_create`)**:
- ✅ Sets `created_by` to current user
- ✅ Sends notification to assigned user
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Validates in serializer:
  - Due date within project dates
  - Assigned user is project member
  - Epic belongs to same project
  - Sprint belongs to same project
  - Epic and sprint belong to same project if both set

**Frontend (`TaskForm.jsx`)**:
- ✅ Collects all required fields
- ✅ Handles epic/sprint selection (filters by project)
- ✅ Validates required fields (title, project, status, priority)
- ✅ Clears assigned_to when project changes
- ✅ Uses `api.post('/tasks/')` correctly

**Issues Found**: 
- ⚠️ **ISSUE**: TaskForm filters epics/sprints by `epic.project === formData.project` but backend returns epic object with nested project, so comparison may fail
- ⚠️ **ISSUE**: TaskForm doesn't validate assigned user is project member before submission

**Fix Needed**: 
1. Update TaskForm to handle nested project objects: `epic.project?.id === formData.project || epic.project === formData.project`
2. Add validation to ensure assigned user is in project members list

---

### 2.2 Update Task
**Backend (`TaskViewSet.perform_update`)**:
- ✅ Sends notification if assignee changed
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Validates same as create

**Frontend (`KanbanTaskPage.jsx`)**:
- ✅ Uses `api.put('/tasks/${id}/')` correctly
- ✅ Handles errors with toast notifications
- ✅ Invalidates queries after update

**Issues Found**: Same as Create Task

---

### 2.3 Delete Task
**Backend (`TaskViewSet.delete`)**:
- ✅ Standard DRF delete
- ✅ Requires `IsAdminOrHigher` permission

**Frontend (`KanbanTaskPage.jsx`)**:
- ✅ Uses confirmation dialog
- ✅ Uses `api.delete('/tasks/${id}/')` correctly
- ✅ Invalidates queries after deletion

**Issues Found**: None

---

### 2.4 Change Task Status
**Backend (`TaskViewSet.change_status`)**:
- ✅ **Permission check**: assignee, creator, or Admin+
- ✅ Validates status is valid
- ✅ Sets `completed_date` when status = 'Completed'
- ✅ Clears `completed_date` when status != 'Completed'
- ✅ Error codes: `permission_denied`, `missing_status`, `invalid_status`

**Frontend (`KanbanTaskPage.jsx`)**:
- ✅ Uses `api.post('/tasks/${id}/change_status/')` correctly
- ✅ Handles 403 errors (permission denied)
- ✅ Optimistic UI update with rollback on error
- ✅ Invalidates queries after status change

**Issues Found**: ✅ **VERIFIED** - Logic matches

---

### 2.5 Add Task to Epic
**Backend (`TaskViewSet.add_to_epic`)**:
- ✅ Validates `epic_id` is provided
- ✅ Validates epic exists
- ✅ Validates epic belongs to same project as task
- ✅ Error codes: `missing_epic_id`, `epic_not_found`, `invalid_project`

**Frontend (`TaskForm.jsx`)**:
- ✅ Allows selecting epic in form
- ✅ Filters epics by project
- ⚠️ **ISSUE**: Directly sets epic in form, doesn't use `taskService.addToEpic()` endpoint

**Issues Found**: 
- ⚠️ **ISSUE**: TaskForm sets epic directly in create/update, which is fine, but if user wants to add task to epic after creation, should use `add_to_epic` endpoint

**Fix Needed**: Consider adding UI to add/remove tasks from epics after creation (separate from form)

---

### 2.6 Remove Task from Epic
**Backend (`TaskViewSet.remove_from_epic`)**:
- ✅ Validates task is in an epic
- ✅ Sets `task.epic = None`
- ✅ Error codes: `not_in_epic`

**Frontend (`taskService.removeFromEpic`)**:
- ✅ Uses `api.post('/tasks/${id}/remove_from_epic/')` correctly
- ⚠️ **ISSUE**: No UI to call this method

**Issues Found**: 
- ⚠️ **ISSUE**: No UI component to remove task from epic

**Fix Needed**: Add UI in TaskDetails or TaskForm to remove epic assignment

---

### 2.7 Add Task to Sprint
**Backend (`SprintViewSet.add_task`)**:
- ✅ Validates `task_id` is provided
- ✅ Validates task exists
- ✅ Validates task belongs to same project as sprint
- ✅ **Prevents adding task to sprint if task is already in another active sprint**
- ✅ Error codes: `missing_field`, `not_found`, `invalid_project`, `task_in_active_sprint`

**Frontend (`TaskForm.jsx`)**:
- ✅ Allows selecting sprint in form
- ✅ Filters sprints by project
- ⚠️ **ISSUE**: Directly sets sprint in form, doesn't use `sprintService.addTask()` endpoint

**Issues Found**: 
- ⚠️ **ISSUE**: TaskForm sets sprint directly in create/update, which is fine, but if user wants to add task to sprint after creation, should use `add_task` endpoint
- ⚠️ **ISSUE**: No validation to prevent adding task to sprint if it's already in another active sprint

**Fix Needed**: 
1. Consider adding UI to add/remove tasks from sprints after creation
2. Add validation in TaskForm to check if task is in another active sprint

---

### 2.8 Remove Task from Sprint
**Backend (`SprintViewSet.remove_task`)**:
- ✅ Validates `task_id` is provided
- ✅ Validates task exists
- ✅ Validates task is in this sprint
- ✅ Sets `task.sprint = None`
- ✅ Error codes: `missing_field`, `not_found`, `task_not_in_sprint`

**Frontend (`taskService.removeFromSprint`)**:
- ✅ Uses `api.post('/tasks/${id}/remove_from_sprint/')` correctly
- ⚠️ **ISSUE**: No UI to call this method

**Issues Found**: 
- ⚠️ **ISSUE**: No UI component to remove task from sprint

**Fix Needed**: Add UI in TaskDetails or TaskForm to remove sprint assignment

---

## 3. SPRINT LOGIC

### 3.1 Create Sprint
**Backend (`SprintViewSet.perform_create`)**:
- ✅ Sets `created_by` to current user
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Validates dates in serializer (within project dates)

**Frontend (`SprintForm.jsx`)**:
- ✅ Collects required fields (name, project, start_date, end_date)
- ✅ Validates required fields
- ✅ Validates end_date > start_date
- ✅ Handles date formatting (splits 'T' if present)
- ✅ Uses `sprintService.create()` correctly

**Issues Found**: None

---

### 3.2 Update Sprint
**Backend (`SprintViewSet.update`)**:
- ✅ Standard DRF update
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Validates dates in serializer

**Frontend (`SprintForm.jsx`)**:
- ✅ Pre-fills form with existing sprint data
- ✅ Handles date formatting correctly
- ✅ Handles nested project objects
- ✅ Uses `sprintService.update()` correctly

**Issues Found**: None

---

### 3.3 Delete Sprint
**Backend (`SprintViewSet.delete`)**:
- ✅ Standard DRF delete
- ✅ Requires `IsAdminOrHigher` permission
- ✅ Tasks' sprint field set to NULL (SET_NULL)

**Frontend (`SprintsPage.jsx`)**:
- ✅ Uses confirmation dialog
- ✅ Uses `sprintService.delete()` correctly
- ✅ Invalidates queries after deletion

**Issues Found**: None

---

### 3.4 Start Sprint
**Backend (`SprintViewSet.start_sprint`)**:
- ✅ **Validates sprint start_date <= today** (cannot start before start date)
- ✅ **Prevents multiple active sprints per project** (checks for existing active sprint)
- ✅ **Prevents starting completed sprint**
- ✅ Sets `status = 'active'`
- ✅ Error codes: `sprint_not_started`, `active_sprint_exists`, `sprint_completed`

**Frontend (`SprintsPage.jsx`)**:
- ✅ Uses `sprintService.start()` correctly
- ✅ Handles specific error codes with appropriate messages
- ✅ Shows "Start Sprint" button only for planned sprints
- ✅ Invalidates queries after starting

**Issues Found**: ✅ **VERIFIED** - Logic matches, error handling is correct

---

### 3.5 Complete Sprint
**Backend (`SprintViewSet.complete_sprint`)**:
- ✅ **Validates sprint is active** (can only complete active sprints)
- ✅ Sets `status = 'completed'`
- ✅ **Moves incomplete tasks back to backlog** (sets `sprint = None` for incomplete tasks)
- ✅ Returns count of incomplete tasks moved
- ✅ Error codes: `sprint_not_active`

**Frontend (`SprintsPage.jsx`)**:
- ✅ Uses `sprintService.complete()` correctly
- ✅ Handles specific error codes
- ✅ Shows count of incomplete tasks moved in success message
- ✅ Invalidates tasks queries (since incomplete tasks are moved)
- ✅ Shows "Complete Sprint" button only for active sprints

**Issues Found**: ✅ **VERIFIED** - Logic matches

---

### 3.6 Add Task to Sprint
**Backend (`SprintViewSet.add_task`)**:
- ✅ Validates `task_id` is provided
- ✅ Validates task exists
- ✅ Validates task belongs to same project as sprint
- ✅ **Prevents adding task if it's already in another active sprint**
- ✅ Sets `task.sprint = sprint`
- ✅ Error codes: `missing_field`, `not_found`, `invalid_project`, `task_in_active_sprint`

**Frontend (`SprintViewSet`)**:
- ⚠️ **ISSUE**: No UI to add tasks to sprint after sprint creation

**Issues Found**: 
- ⚠️ **ISSUE**: No UI component to add tasks to sprint (should be in SprintCard or SprintDetails)

**Fix Needed**: Add UI in SprintCard or SprintDetails to add/remove tasks

---

### 3.7 Remove Task from Sprint
**Backend (`SprintViewSet.remove_task`)**:
- ✅ Validates `task_id` is provided
- ✅ Validates task exists
- ✅ Validates task is in this sprint
- ✅ Sets `task.sprint = None`
- ✅ Error codes: `missing_field`, `not_found`, `task_not_in_sprint`

**Frontend (`SprintViewSet`)**:
- ⚠️ **ISSUE**: No UI to remove tasks from sprint

**Issues Found**: 
- ⚠️ **ISSUE**: No UI component to remove tasks from sprint

**Fix Needed**: Add UI in SprintCard or SprintDetails to remove tasks

---

## 4. SUMMARY OF ISSUES

### Critical Issues (Must Fix):
1. **TaskForm epic/sprint filtering**: May fail if epic.project is nested object
2. **TaskForm assigned user validation**: Should validate user is project member before submission

### Medium Issues (Should Fix):
3. **No UI to add/remove tasks from epics after creation**: Should add TaskDetails or separate component
4. **No UI to add/remove tasks from sprints after creation**: Should add SprintCard or SprintDetails component
5. **No validation in TaskForm for active sprint conflict**: Should check if task is in another active sprint

### Low Priority (Nice to Have):
6. **TaskForm could use dedicated endpoints**: Consider using `add_to_epic` and `add_task` endpoints instead of direct assignment in form

---

## 5. RECOMMENDATIONS

1. **Fix TaskForm epic/sprint filtering** to handle nested project objects
2. **Add validation in TaskForm** to ensure assigned user is project member
3. **Add TaskDetails component** with ability to add/remove epic/sprint assignments
4. **Add SprintDetails component** with task management UI
5. **Add EpicDetails component** with task management UI
6. **Add validation** in TaskForm to prevent adding task to sprint if it's in another active sprint

---

## 6. VERIFIED WORKING LOGIC

✅ Project create/update/delete
✅ Project add/remove member (with all validations)
✅ Project archive/activate
✅ Task create/update/delete
✅ Task change status (with permission checks)
✅ Sprint create/update/delete
✅ Sprint start (with all validations)
✅ Sprint complete (with task movement)
✅ Error handling and error codes
✅ Permission checks
✅ Query invalidation after mutations

