const VARIANT_CLASSES = {
  primary: 'bg-emerald-700 hover:bg-emerald-800 text-white border border-transparent shadow-sm',
  secondary: 'bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 shadow-sm',
  subtle: 'bg-gray-100 hover:bg-gray-200 text-gray-800 border border-transparent',
  danger: 'bg-red-700 hover:bg-red-800 text-white border border-transparent shadow-sm',
  dangerOutline: 'bg-red-50 hover:bg-red-100 text-red-800 border border-red-300',
  warning: 'bg-amber-700 hover:bg-amber-800 text-white border border-transparent shadow-sm',
  warningOutline: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300',
  ghost: 'bg-transparent hover:bg-gray-100 text-gray-700 border border-transparent',
};

const SIZE_CLASSES = {
  sm: 'min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs',
  md: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs sm:text-sm',
  lg: 'min-h-[44px] px-5 py-2.5 text-sm sm:text-base',
};

export function buttonClasses({
  variant = 'primary',
  size = 'md',
  className = '',
  fullWidth = false,
} = {}) {
  const variantCls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const widthCls = fullWidth ? 'w-full' : '';

  return `inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed ${variantCls} ${sizeCls} ${widthCls} ${className}`.trim();
}
