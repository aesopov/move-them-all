class_name AudioSettings
extends RefCounted
## Shared controls for the welcome and pause overlays.

static func populate(overlay: Overlay) -> void:
	_audio_row(overlay, "Sound volume", Sound.volume, Sound.sfx_enabled,
		Sound.set_volume, Sound.set_sfx_enabled, true)
	_audio_row(overlay, "Music volume", Sound.music_volume, Sound.music_enabled,
		Sound.set_music_volume, Sound.set_music_enabled)
	var link := LinkButton.new()
	link.text = TranslationServer.translate("Music credits")
	link.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	link.custom_minimum_size.y = 32
	link.add_theme_font_size_override("font_size", 14)
	link.pressed.connect(func(): _open_credits(overlay))
	overlay.get_node("%Body").add_child(link)


static func _audio_row(overlay: Overlay, title: String, value: float, enabled: bool,
		set_volume: Callable, set_enabled: Callable, preview := false) -> void:
	var label := overlay.add_text(TranslationServer.translate(title) + ": %d%%" % roundi(value * 100))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	overlay.get_node("%Body").add_child(row)
	var toggle := CheckBox.new()
	toggle.add_theme_icon_override("checked", preload("res://ui/icons/audio_checked.svg"))
	toggle.add_theme_icon_override("unchecked", preload("res://ui/icons/audio_unchecked.svg"))
	toggle.button_pressed = enabled
	toggle.tooltip_text = TranslationServer.translate(title)
	toggle.custom_minimum_size = Vector2(44, 44)
	for state in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		toggle.add_theme_stylebox_override(state, StyleBoxEmpty.new())
	row.add_child(toggle)
	var slider := HSlider.new()
	slider.min_value = 0
	slider.max_value = 100
	slider.step = 1
	slider.value = value * 100.0
	slider.custom_minimum_size = Vector2(0, 44)
	slider.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	slider.editable = enabled
	slider.modulate.a = 1.0 if enabled else 0.45
	row.add_child(slider)
	toggle.toggled.connect(func(on: bool):
		set_enabled.call(on)
		slider.editable = on
		slider.modulate.a = 1.0 if on else 0.45)
	slider.value_changed.connect(func(amount: float):
		set_volume.call(amount / 100.0)
		label.text = TranslationServer.translate(title) + ": %d%%" % roundi(amount))
	if preview:
		slider.drag_ended.connect(func(_changed: bool): Sound.play("select"))


static func _open_credits(parent: Overlay) -> void:
	var overlay: Overlay = preload("res://scenes/components/overlay.tscn").instantiate()
	parent.add_child(overlay)
	overlay.set_title(TranslationServer.translate("Music credits"))
	var credits := RichTextLabel.new()
	credits.bbcode_enabled = true
	credits.fit_content = true
	credits.scroll_active = false
	credits.add_theme_font_size_override("normal_font_size", 13)
	credits.text = "[center]Vivaldi · Winter, I. Allegro non molto\n© John Harrison — violin\nRobert Turizziani · Wichita State University Chamber Players\n[url=https://commons.wikimedia.org/wiki/File:Vivaldi_-_Four_Seasons_4_Winter_mvt_1_Allegro_non_molto_-_John_Harrison_violin.oga]Wikimedia Commons[/url] · [url=https://creativecommons.org/licenses/by-sa/4.0/]CC BY-SA 4.0[/url][/center]"
	credits.meta_clicked.connect(func(url): OS.shell_open(str(url)))
	overlay.get_node("%Body").add_child(credits)
	overlay.add_button(TranslationServer.translate("Close"), overlay.queue_free)
