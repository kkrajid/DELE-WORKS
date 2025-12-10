/**
 * Priority utility functions
 * Backend uses integers: 1=Low, 2=Medium, 3=High, 4=Critical
 */

export const PRIORITY_MAP = {
  1: 'Low',
  2: 'Medium',
  3: 'High',
  4: 'Critical'
};

export const PRIORITY_COLORS = {
  1: 'bg-green-100 text-green-800',
  2: 'bg-yellow-100 text-yellow-800',
  3: 'bg-red-100 text-red-800',
  4: 'bg-purple-100 text-purple-800'
};

/**
 * Get priority label from integer
 * @param {number|string} priority - Priority integer (1-4)
 * @returns {string} Priority label
 */
export const getPriorityLabel = (priority) => {
  const num = typeof priority === 'string' ? parseInt(priority, 10) : priority;
  return PRIORITY_MAP[num] || 'Medium';
};

/**
 * Get priority color class from integer
 * @param {number|string} priority - Priority integer (1-4)
 * @returns {string} Tailwind color classes
 */
export const getPriorityColor = (priority) => {
  const num = typeof priority === 'string' ? parseInt(priority, 10) : priority;
  return PRIORITY_COLORS[num] || PRIORITY_COLORS[2];
};

/**
 * Get priority integer from label (for backward compatibility)
 * @param {string} label - Priority label
 * @returns {number} Priority integer
 */
export const getPriorityValue = (label) => {
  const map = {
    'Low': 1,
    'Medium': 2,
    'High': 3,
    'Critical': 4
  };
  return map[label] || 2;
};





