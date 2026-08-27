type BrandLogoProps = {
  className?: string;
  imageClassName?: string;
  textClassName?: string;
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
};

const sizeMap = {
  sm: 'w-8 h-8',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

const textSizeMap = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-3xl',
};

const BrandLogo = ({
  className = '',
  imageClassName = '',
  textClassName = '',
  showText = true,
  size = 'md',
  compact = false,
}: BrandLogoProps) => {
  const imageSizeClass = sizeMap[size];

  return (
    <div className={`flex items-center gap-3 ${className}`.trim()}>
      <img
        src="/pathfinderpal-icon.svg"
        alt="Pathfinder Pal logo"
        className={`shrink-0 object-contain ${imageSizeClass} ${imageClassName}`.trim()}
      />
      {showText && (
        <span
          className={`font-display font-bold ${textSizeMap[size]} text-glow ${textClassName}`.trim()}
        >
          {compact ? 'Pathfinder Pal' : 'PlacementPal'}
        </span>
      )}
    </div>
  );
};

export default BrandLogo;