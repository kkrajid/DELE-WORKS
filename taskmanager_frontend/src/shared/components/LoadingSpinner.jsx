const LoadingSpinner = ({ size = 'md', className = '' }) => {
  const sizeClasses = {
    sm: 'h-6 w-6 border-2',
    md: 'h-12 w-12 border-4',
    lg: 'h-16 w-16 border-4',
  };

  return (
    <div className={`flex justify-center items-center h-full ${className}`}>
      <div className={`animate-spin rounded-full ${sizeClasses[size]} border-neutral-500 border-t-transparent`}></div>
    </div>
  );
};

export default LoadingSpinner;





