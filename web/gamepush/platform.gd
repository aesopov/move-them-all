extends "res://scripts/ui/platform.gd"
## GamePush readiness follows the first interactive screen, including direct launch.
var _readiness_pending := false

func menu_ready() -> void:
	if bridge == null or _ready_sent or _readiness_pending: return
	_readiness_pending = true
	# The welcome scene may immediately hide and begin loading a saved level.
	await get_tree().process_frame
	await get_tree().process_frame
	while not entry_ready(get_tree().current_scene, App._loading_level):
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	_ready_sent = true
	bridge.loadingReady()

func entry_ready(scene: Node, loading: bool) -> bool:
	if loading or not is_instance_valid(scene): return false
	if scene.scene_file_path == App.SCENES.game:
		var intro = scene.get("_intro")
		return is_instance_valid(intro) and intro.get("_appeared") == true
	return scene is Control and scene.is_visible_in_tree()
