import {
	Cascader,
	Checkbox,
	DatePicker,
	Input,
	InputNumber,
	Radio,
	Select,
	Slider,
	Switch,
	TimePicker,
	TreeSelect,
	Upload
} from 'antd'
import { PasswordInput } from '../form-controls/PasswordInput'

export const builtInWidgets: {
	Input: typeof Input
	Password: typeof Input.Password
	PasswordInput: typeof PasswordInput
	TextArea: typeof Input.TextArea
	InputNumber: typeof InputNumber
	Select: typeof Select
	Checkbox: typeof Checkbox
	CheckboxGroup: typeof Checkbox.Group
	Radio: typeof Radio
	RadioGroup: typeof Radio.Group
	Switch: typeof Switch
	DatePicker: typeof DatePicker
	RangePicker: typeof DatePicker.RangePicker
	TimePicker: typeof TimePicker
	Cascader: typeof Cascader
	TreeSelect: typeof TreeSelect
	Slider: typeof Slider
	Upload: typeof Upload
} = {
	Input,
	Password: Input.Password,
	PasswordInput,
	TextArea: Input.TextArea,
	InputNumber,
	Select,
	Checkbox,
	CheckboxGroup: Checkbox.Group,
	Radio,
	RadioGroup: Radio.Group,
	Switch,
	DatePicker,
	RangePicker: DatePicker.RangePicker,
	TimePicker,
	Cascader,
	TreeSelect,
	Slider,
	Upload
}
