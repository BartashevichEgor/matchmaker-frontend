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
  return <CatalogItemPicker
    {...props}
    itemName="роль"
    placeholder="Начните вводить роль"
    notFoundMessage="Роли не найдены. Можно добавить свою роль."
    allowCreate={props.allowCreate ?? true}
    searchItems={searchRoles}
    createItem={createRole}
  />;
}
