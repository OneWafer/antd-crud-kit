import type { FormProps } from 'antd'
import type { PropsWithChildren, ReactNode } from 'react'
import type { FormFieldsProps, WidgetRegistry } from '../FormFields'

export type SchemaFormProps<
	Values = Record<string, unknown>,
	Custom extends WidgetRegistry = Record<never, never>
> = PropsWithChildren<Omit<FormProps<Values>, 'fields'>> &
	Pick<FormFieldsProps<Values, Custom>, 'fields' | 'widgets' | 'columns' | 'columnGap' | 'display'> & {
		actions?: ReactNode
		labelWidth?: number
	}
