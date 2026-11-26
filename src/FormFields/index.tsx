import { Form } from 'antd'
import type { CSSProperties, ElementType } from 'react'
import type { FormFieldsProps, WidgetRegistry } from './types'
import { builtInWidgets } from './widgets'

export type { FormField, FormFieldsProps, WidgetRegistry } from './types'

export function FormFields<Values = Record<string, unknown>, Custom extends WidgetRegistry = Record<never, never>>({
	fields = [],
	widgets,
	columns = 2,
	columnGap = 16,
	display = 'grid',
	className,
	style,
	children
}: FormFieldsProps<Values, Custom>) {
	if (!Number.isInteger(columns) || columns < 1) throw new RangeError('FormFields 的 columns 必须是正整数')
	if (!Number.isFinite(columnGap) || columnGap < 0) throw new RangeError('FormFields 的 columnGap 必须是非负数')
	if (fields.length === 0 && !children) return null

	const registry: WidgetRegistry = { ...builtInWidgets, ...widgets }
	const fieldsStyle = {
		'--crud-kit-columns': columns,
		'--crud-kit-column-gap': `${columnGap}px`,
		...style
	} as CSSProperties

	return (
		<div
			className={`crud-kit-form-fields${display === 'flex' ? ' crud-kit-form-fields-flex' : ''}${className ? ` ${className}` : ''}`}
			style={fieldsStyle}
		>
			{fields.map(field => {
				const {
					widget,
					widgetProps,
					name,
					visible = true,
					condition,
					block,
					span = 1,
					className,
					style,
					valuePropName,
					...itemProps
				} = field
				if (!visible) return null
				if (!Number.isInteger(span) || span < 1) throw new RangeError('FormFields 字段的 span 必须是正整数')
				if (typeof widget === 'string' && !Object.hasOwn(registry, widget))
					throw new Error(`FormFields 未注册控件「${widget}」，请通过 widgets 注入`)

				const Widget: ElementType = typeof widget === 'string' ? registry[widget] : widget
				const checked =
					widget === 'Switch' ||
					widget === 'Checkbox' ||
					Widget === builtInWidgets.Switch ||
					Widget === builtInWidgets.Checkbox
				const key = JSON.stringify(name)
				const itemStyle = { '--crud-kit-field-span': Math.min(span, columns), ...style } as CSSProperties
				const item = (
					<Form.Item<Values>
						{...itemProps}
						name={name}
						style={itemStyle}
						className={`crud-kit-form-field${block ? ' crud-kit-form-field-block' : ''}${className ? ` ${className}` : ''}`}
						valuePropName={valuePropName ?? (checked ? 'checked' : 'value')}
						key={key}
					>
						<Widget {...widgetProps} />
					</Form.Item>
				)
				if (!condition) return item
				return (
					<Form.Item noStyle shouldUpdate key={key}>
						{({ getFieldValue }) => (condition.callback(getFieldValue(condition.key)) ? item : null)}
					</Form.Item>
				)
			})}
			{children}
		</div>
	)
}
