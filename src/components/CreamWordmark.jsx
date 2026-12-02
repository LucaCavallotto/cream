import Star from './Star.jsx';

export default function CreamWordmark({ as: Element = 'span', children, ...props }) {
  return (
    <Element className="cream-wordmark" {...props}>
      cream{children}<span aria-hidden="true"><Star /></span>
    </Element>
  );
}
