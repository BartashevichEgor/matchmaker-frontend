import { tr, useLocale } from '../../../shared/i18n/index';
import { CatalogItemPicker } from '../../catalog/ui/CatalogItemPicker';
import { createRole, searchRoles, type CatalogItem } from '../../../shared/lib/api/cards-api';

type RolePickerProps = {
  value: CatalogItem[];
  onChange: (value: CatalogItem[]) => void;
  multiple: boolean;
  label: string;
  allowCreate?: boolean;
};

export function RolePicker(props: RolePickerProps) {
  useLocale();
  return <CatalogItemPicker
    {...props}
    itemName={tr('role_noun')}
    placeholder={tr('start_typing_a_role')}
    notFoundMessage={tr('no_roles_found_you_can_add_your_own_role')}
    allowCreate={props.allowCreate ?? true}
    searchItems={searchRoles}
    createItem={createRole}
  />;
}
