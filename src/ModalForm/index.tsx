import type { ModalProps } from 'antd'
import { Form, Modal } from 'antd'
import { useEffect, useRef } from 'react'
import type { WidgetRegistry } from '../FormFields'
import type { SchemaFormProps } from '../SchemaForm'
import { SchemaForm } from '../SchemaForm'

type FormKeys =
	| 'name'
	| 'form'
	| 'fields'
	| 'widgets'
	| 'columns'
	| 'columnGap'
	| 'display'
	| 'labelWidth'
	| 'layout'
	| 'variant'
	| 'initialValues'
	| 'children'

export type ModalFormProps<
	Values = Record<string, unknown>,
	Custom extends WidgetRegistry = Record<never, never>
> = Omit<ModalProps, 'onOk'> &
	Pick<SchemaFormProps<Values, Custom>, FormKeys> & {
		values?: Values
		onOk?: (values: Values) => void | Promise<void>
	}

export function ModalForm<Values = Record<string, unknown>, Custom extends WidgetRegistry = Record<never, never>>({
	name,
	form,
	fields,
	widgets,
	columns,
	columnGap,
	display,
	labelWidth,
	layout,
	variant,
	initialValues,
	children,
	values,
	open,
	onOk,
	...props
}: ModalFormProps<Values, Custom>) {
	const [innerForm] = Form.useForm<Values>()
	const resultForm = form ?? innerForm

	const valuesRef = useRef(values)
	valuesRef.current = values
	const wasOpen = useRef(false)
	useEffect(() => {
		if (open && !wasOpen.current) {
			resultForm.resetFields()
			if (valuesRef.current) resultForm.setFieldsValue(valuesRef.current)
		} else if (!open && wasOpen.current) {
			resultForm.resetFields()
		}
		wasOpen.current = !!open
	}, [open, resultForm])

	return (
		<Modal mask={{ closable: false }} {...props} open={open} onOk={() => resultForm.submit()}>
			<SchemaForm<Values, Custom>
				name={name}
				form={resultForm}
				fields={fields}
				widgets={widgets}
				columns={columns}
				columnGap={columnGap}
				display={display}
				labelWidth={labelWidth}
				layout={layout}
				variant={variant}
				initialValues={initialValues}
				onFinish={values => onOk?.(values)}
			>
				{children}
			</SchemaForm>
		</Modal>
	)
}
