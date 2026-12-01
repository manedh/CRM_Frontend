import {usePermission} from '../../hooks/usePermission'; export function PermissionGuard({perm,children,fallback=null}){const{can}=usePermission();return can(perm)?children:fallback}
