import { useState } from 'react';
import { Input } from '../common/Input';
export function PasswordInput({ strength = false, ...props }) {
  const [visible, setVisible] = useState(false);
  const value = props.value || '';
  const score = [value.length >= 12 && value.length <= 128 && !/\s/.test(value), /[a-z]/.test(value), /[A-Z]/.test(value), /[0-9]/.test(value), /[^A-Za-z0-9\s]/.test(value)].filter(Boolean).length;
  return <div className="stack"><div className="row"><Input {...props} type={visible ? 'text' : 'password'} /><button className="btn btn-secondary" type="button" disabled={props.disabled} aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button></div>{strength && <div><meter min="0" max="5" value={score} aria-label="Password strength" /> <span className="cell-sub">{!value ? 'Enter a password' : score === 5 ? 'Meets password policy' : 'Needs improvement'}</span></div>}</div>;
}
