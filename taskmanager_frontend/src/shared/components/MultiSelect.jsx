import { useState, useRef, useEffect, useCallback, memo } from "react"

const MultiSelect = ({ options, selected, onChange, placeholder = "Select items..." }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedItems, setSelectedItems] = useState(selected || [])
  const [filteredOptions, setFilteredOptions] = useState(options)
  const dropdownRef = useRef(null)

  // Update internal state when selected prop changes
  useEffect(() => {
    setSelectedItems(selected || [])
  }, [selected])

  // Update filtered options when options change or search term changes
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredOptions(options)
    } else {
      const filtered = options.filter((option) => option.label.toLowerCase().includes(searchTerm.toLowerCase()))
      setFilteredOptions(filtered)
    }
  }, [options, searchTerm])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  // Handle selection toggle
  const handleSelect = useCallback(
    (value) => {
      const newSelectedItems = selectedItems.includes(value)
        ? selectedItems.filter((item) => item !== value)
        : [...selectedItems, value]

      setSelectedItems(newSelectedItems)
      onChange(newSelectedItems)
    },
    [selectedItems, onChange],
  )

  // Remove a selected item
  const handleRemove = useCallback(
    (value, e) => {
      e.stopPropagation()
      const newSelectedItems = selectedItems.filter((item) => item !== value)
      setSelectedItems(newSelectedItems)
      onChange(newSelectedItems)
    },
    [selectedItems, onChange],
  )

  // Handle search input change without re-rendering parent
  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value)
  }, [])

  // Get label for a value
  const getLabel = useCallback(
    (value) => {
      const option = options.find((option) => option.value === value)
      return option ? option.label : value
    },
    [options],
  )

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        className="w-full min-h-10 px-3 py-2 border rounded-md flex flex-wrap gap-1 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
        onClick={() => setIsOpen(!isOpen)}
      >
        {selectedItems.length === 0 ? (
          <span className="text-gray-500 dark:text-gray-400">{placeholder}</span>
        ) : (
          selectedItems.map((value) => (
            <span
              key={value}
              className="bg-gray-200 dark:bg-gray-600 text-gray-800 dark:text-gray-200 px-2 py-1 rounded-md text-sm flex items-center mr-1 mb-1"
            >
              {getLabel(value)}
              <button className="ml-1 focus:outline-none" onClick={(e) => handleRemove(value, e)}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-3 w-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))
        )}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4 ml-auto"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-md shadow-lg">
          <div className="p-2">
            <input
              type="text"
              placeholder="Search..."
              className="w-full px-3 py-2 border dark:bg-gray-700 dark:border-gray-600 dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={searchTerm}
              onChange={handleSearchChange}
              onClick={(e) => e.stopPropagation()}
              autoFocus
            />
          </div>
          <div className="max-h-60 overflow-y-auto">
            {filteredOptions.length === 0 ? (
              <div className="p-2 text-center text-gray-500 dark:text-gray-400">No items found</div>
            ) : (
              filteredOptions.map((option) => (
                <div
                  key={option.value}
                  className={`p-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 ${
                    selectedItems.includes(option.value) ? "bg-blue-50 dark:bg-blue-900/20" : ""
                  }`}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleSelect(option.value)
                  }}
                >
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      checked={selectedItems.includes(option.value)}
                      onChange={() => {}}
                      className="mr-2"
                    />
                    <span className="dark:text-gray-200">{option.label}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default memo(MultiSelect)





