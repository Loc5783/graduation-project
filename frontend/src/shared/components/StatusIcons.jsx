/**
 * Bộ icon SVG nét mảnh tối giản dùng chung, đồng bộ phong cách với AuthIcons.jsx.
 * Thay thế emoji (🚨 ⚠️ ℹ️ 🏠 ✨ 👍 ...) trong các thẻ "human-centric" để giao diện
 * nhất quán, chuyên nghiệp, không phụ thuộc cách mỗi hệ điều hành/trình duyệt vẽ emoji.
 *
 * Mỗi icon là một <svg> 24x24, width/height = 1em và stroke = currentColor, nên khi
 * truyền đúng className cũ (nơi trước đây định cỡ bằng font-size cho emoji), icon sẽ
 * tự động có cùng kích thước và màu như span cũ — không cần sửa lại CSS.
 */

function IconBase({ children, className, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

export function HomeIcon(props) {
  return (
    <IconBase {...props}>
      <path d="m3 11 9-8 9 8" />
      <path d="M5 10v10h14V10" />
    </IconBase>
  );
}

export function SlidersIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M3 7h4m5 0h9M3 17h9m5 0h4" />
      <circle cx="9.5" cy="7" r="2.5" />
      <circle cx="14.5" cy="17" r="2.5" />
    </IconBase>
  );
}

export function AwayIcon(props) {
  return (
    <IconBase {...props}>
      <circle cx="13" cy="4" r="2" />
      <path d="m7 21 2-6 3-2 1-4" />
      <path d="m10 11 3 2 4-1" />
      <path d="m9 15-3 2v4" />
    </IconBase>
  );
}

export function MoonIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
    </IconBase>
  );
}

export function AlertTriangleIcon(props) {
  return (
    <IconBase {...props}>
      <path d="m10.3 3.9-7.7 13A1.5 1.5 0 0 0 3.9 19h16.2a1.5 1.5 0 0 0 1.3-2.2l-7.7-13a1.5 1.5 0 0 0-2.6 0Z" />
      <path d="M12 9v4" />
      <path d="M12 16.5h.01" />
    </IconBase>
  );
}

export function AlertCircleIcon(props) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5" />
      <path d="M12 16.5h.01" />
    </IconBase>
  );
}

export function InfoIcon(props) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16.5v-5" />
      <path d="M12 7.5h.01" />
    </IconBase>
  );
}

export function CheckIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M20 6 9 17l-5-5" />
    </IconBase>
  );
}

export function CloseIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </IconBase>
  );
}

export function ChevronUpIcon(props) {
  return (
    <IconBase {...props}>
      <path d="m18 15-6-6-6 6" />
    </IconBase>
  );
}

export function ChevronDownIcon(props) {
  return (
    <IconBase {...props}>
      <path d="m6 9 6 6 6-6" />
    </IconBase>
  );
}

export function ClockIcon(props) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </IconBase>
  );
}

export function SignalOffIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M2 2l20 20" />
      <path d="M8.5 16.5a5 5 0 0 1 4-1.8" />
      <path d="M5 13a9 9 0 0 1 3.5-2.2" />
      <path d="M12.5 8.1A13 13 0 0 1 19 10.5" />
      <path d="M15.5 5.1A17 17 0 0 1 22 8" />
      <path d="M12 19.5h.01" />
    </IconBase>
  );
}

export function ShieldCheckIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M12 21s7-3.5 7-9V5.5L12 3 5 5.5V12c0 5.5 7 9 7 9z" />
      <path d="m9 12 2 2 4-4" />
    </IconBase>
  );
}

export function LockIcon(props) {
  return (
    <IconBase {...props}>
      <rect width="16" height="11" x="4" y="11" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </IconBase>
  );
}

export function SparkleIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M12 3v4" />
      <path d="M12 17v4" />
      <path d="M3 12h4" />
      <path d="M17 12h4" />
      <path d="m5.6 5.6 2.8 2.8" />
      <path d="m15.6 15.6 2.8 2.8" />
      <path d="m18.4 5.6-2.8 2.8" />
      <path d="m8.4 15.6-2.8 2.8" />
    </IconBase>
  );
}

export function ThumbsUpIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M7 11v9" />
      <path d="M11 20h6.3a2 2 0 0 0 2-1.6l1.2-6A2 2 0 0 0 18.5 10H14l1-4.5A1.8 1.8 0 0 0 13.3 3L7 11" />
    </IconBase>
  );
}

export function ThumbsDownIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M17 13V4" />
      <path d="M13 4H6.7a2 2 0 0 0-2 1.6l-1.2 6A2 2 0 0 0 5.5 14H10l-1 4.5A1.8 1.8 0 0 0 10.7 21L17 13" />
    </IconBase>
  );
}

export function LightbulbIcon(props) {
  return (
    <IconBase {...props}>
      <path d="M9 18h6" />
      <path d="M10 22h4" />
      <path d="M12 2a6 6 0 0 0-4 10.5c.6.5 1 1.3 1 2.1V15h6v-.4c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 2z" />
    </IconBase>
  );
}
