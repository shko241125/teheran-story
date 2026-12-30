extends SceneTree

# Optional, offline Godot 4 rig check. No .godot import database or converted
# game assets are required. Run the deferred measurement after engine startup.
func _initialize() -> void:
    measure.call_deferred()

func measure() -> void:
    var args := OS.get_cmdline_user_args()
    if args.size() != 1:
        printerr("Pass the path to han_isol.glb after --")
        quit(1)
        return
    var source := GLTFDocument.new()
    var state := GLTFState.new()
    state.handle_binary_image = GLTFState.HANDLE_BINARY_DISCARD_TEXTURES
    var bytes := FileAccess.get_file_as_bytes(args[0])
    if bytes.is_empty() or source.append_from_buffer(bytes, "", state) != OK:
        printerr("Could not read the GLB")
        quit(1)
        return
    var model := source.generate_scene(state, 60)
    root.add_child(model)
    var skeleton: Skeleton3D = model.find_children("*", "Skeleton3D", true, false)[0]
    var player: AnimationPlayer = model.find_children("*", "AnimationPlayer", true, false)[0]
    var chest := skeleton.find_bone("chest")
    print(skeleton.get_bone_count(), " bones, ", player.get_animation_list().size(), " clips")
    if chest < 0 or skeleton.get_bone_count() != 52:
        printerr("Unexpected character skeleton")
        quit(1)
        return
    # Match the point sampled by Activewear, in skeleton space. The steering
    # take is an input sweep, so it has no real-time acceleration estimate.
    for pose in ["idle", "walk", "run", "sprint", "drive", "steer", "enter_car", "exit_car"]:
        if not player.has_animation(pose):
            printerr("Missing animation ", pose)
            quit(1)
            return
        var anim := player.get_animation(pose)
        player.play(pose)
        var points: Array[Vector3] = []
        var lo := Vector3.ONE * 100.0
        var hi := -lo
        var count := roundi(anim.length * 60)
        for i in range(count + 1):
            player.seek(anim.length * i / count, true)
            var point := skeleton.get_bone_global_pose(chest) * Vector3(0, .097, -.105)
            lo = lo.min(point)
            hi = hi.max(point)
            points.push_back(point)
        var accel := Vector3.ZERO
        var seconds := 2 * anim.length / count
        for i in range(2, count - 1):
            var a := (points[i-2] + points[i+2] - points[i]*2) / (seconds*seconds)
            accel = accel.max(a.abs())
        print(pose, " travel mm ", (hi-lo)*1000, "" if pose == "steer" else " peak m/s2 " + str(accel))
    model.free()
    quit()
