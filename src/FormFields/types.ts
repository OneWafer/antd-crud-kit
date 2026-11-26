import type { FormInstance, FormItemProps } from 'antd'
import type { ComponentProps, CSSProperties, ElementType, PropsWithChildren } from 'react'
import type { builtInWidgets } from './widgets'

export type WidgetRegistry = Record<string, ElementType>

type AvailableWidgets<Custom extends WidgetRegistry> = Omit<typeof builtInWidgets, keyof Custom> & Custom

type WidgetConfig<Custom extends WidgetRegistry> = {
	[Key in keyof AvailableWidgets<Custom> & string]: {
		widget: Key
		widgetProps?: ComponentProps<Extract<AvailableWidgets<Custom>[Key], ElementType>>
	}
}[keyof AvailableWidgets<Custom> & string]

type FieldName<Values> = NonNullable<FormItemProps<Values>['name']>

export type FormField<Values = Record<string, unknown>, Custom extends WidgetRegistry = Record<never, never>> = Omit<
	FormItemProps<Values>,
	'name' | 'children'
> & {
	name: FieldName<Values>
	visible?: boolean
	block?: boolean
	span?: number
	condition?: {
		key: FieldName<Values>
		callback: (value: ReturnType<FormInstance<Values>['getFieldValue']>) => boolean
	}
} & (WidgetConfig<Custom> | { widget: Exclude<ElementType, string>; widgetProps?: Record<string, unknown> })

export type FormFieldsProps<
	Values = Record<string, unknown>,
	Custom extends WidgetRegistry = Record<never, never>
> = PropsWithChildren<{
	fields?: FormField<Values, Custom>[]
	widgets?: Custom
	columns?: number
	columnGap?: number
	display?: 'grid' | 'flex'
	className?: string
	style?: CSSProperties
}>
